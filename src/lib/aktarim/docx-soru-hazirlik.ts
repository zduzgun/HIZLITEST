import JSZip from "jszip";
import { DOCX_MAX_BYTES } from "./upload-security";
import { wordSutunlariniSirala } from "./docx-sutun-duzeni";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const MAX_EXPANDED = 64 * 1024 * 1024;
const MAX_XML = 8 * 1024 * 1024;
const MAX_FILES = 4096;
type Level = { format: string; text: string; start: number; restart: number | null; style: string | null };
type Num = { abstract: string; overrides: Map<number, Partial<Level>> };
type Numbering = { id: string | null; level: number | null };
// JSZip 3.10.1 exposes this browser stream API, but its bundled declarations
// only describe async()/nodeStream(). Keep the missing surface narrowly typed.
interface ByteStream {
  on(event: "data", listener: (chunk: Uint8Array) => void): ByteStream;
  on(event: "error", listener: (error: Error) => void): ByteStream;
  on(event: "end", listener: () => void): ByteStream;
  pause(): ByteStream;
  resume(): ByteStream;
}

function child(el: Element | null, name: string): Element | null {
  return el ? Array.from(el.children).find(e => e.namespaceURI === W && e.localName === name) ?? null : null;
}
function value(el: Element | null, name: string): string | null {
  return child(el, name)?.getAttributeNS(W, "val") ?? null;
}
function integer(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  if (!/^\d{1,6}$/.test(raw)) throw new Error("DOCX liste numarası geçerli değil.");
  return Number(raw);
}
function xml(text: string): XMLDocument {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error("DOCX içinde desteklenmeyen XML tanımı var.");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("DOCX belge yapısı okunamadı.");
  return doc;
}
function readNumbering(el: Element | null): Numbering {
  return { id: value(el, "numId"), level: child(el, "ilvl") ? integer(value(el, "ilvl"), 0) : null };
}
function level(el: Element): Partial<Level> {
  const result: Partial<Level> = {};
  const format = value(el, "numFmt"), text = value(el, "lvlText");
  if (format !== null) result.format = format;
  if (text !== null) result.text = text;
  if (child(el, "start")) result.start = integer(value(el, "start"), 1);
  if (child(el, "lvlRestart")) result.restart = integer(value(el, "lvlRestart"), 0);
  if (child(el, "pStyle")) result.style = value(el, "pStyle");
  return result;
}

// Read through JSZip's public stream API, enforcing actual expanded bytes,
// including images. A forged ZIP size cannot bypass the decompression budget.
async function boundedArchive(buffer: ArrayBuffer): Promise<{ zip: JSZip; texts: Map<string, string> }> {
  if (buffer.byteLength > DOCX_MAX_BYTES) throw new Error("DOCX dosyası en fazla 10 MB olabilir.");
  const zip = await JSZip.loadAsync(buffer);
  const files = Object.values(zip.files);
  if (files.length > MAX_FILES) throw new Error("DOCX içinde çok fazla dosya var.");
  const texts = new Map<string, string>();
  let expanded = 0;
  for (const file of files) {
    if (file.dir) continue;
    const keep = /\.(?:xml|rels)$/i.test(file.name);
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    await new Promise<void>((resolve, reject) => {
      const stream = (file as JSZip.JSZipObject & { internalStream(type: "uint8array"): ByteStream }).internalStream("uint8array");
      let stopped = false;
      stream.on("data", (chunk: Uint8Array) => {
        if (stopped) return;
        bytes += chunk.byteLength; expanded += chunk.byteLength;
        if (expanded > MAX_EXPANDED || (keep && bytes > MAX_XML)) {
          stopped = true; stream.pause();
          reject(new Error("DOCX açılmış içerik sınırını aşıyor; belgeyi daha küçük parçalara ayırın."));
        } else if (keep) chunks.push(chunk);
      });
      stream.on("error", reject);
      stream.on("end", () => resolve());
      stream.resume();
    });
    if (keep) {
      const data = new Uint8Array(bytes);
      let at = 0;
      for (const chunk of chunks) { data.set(chunk, at); at += chunk.byteLength; }
      const encoding = data[0] === 0xff && data[1] === 0xfe ? "utf-16le"
        : data[0] === 0xfe && data[1] === 0xff ? "utf-16be" : "utf-8";
      texts.set(file.name, new TextDecoder(encoding, { fatal: true }).decode(data));
    }
  }
  return { zip, texts };
}

function relatedPath(texts: Map<string, string>, rels: string, kind: string, base: string, fallback: string): string {
  const source = texts.get(rels);
  if (!source) return fallback;
  const rel = Array.from(xml(source).getElementsByTagNameNS("*", "Relationship"))
    .find(e => e.getAttribute("Type")?.endsWith("/" + kind));
  if (!rel) return fallback;
  const target = rel.getAttribute("Target") ?? "";
  if (rel.getAttribute("TargetMode") === "External" || /[\\\u0000-\u001f]|^[a-z]+:/i.test(target)) {
    throw new Error("DOCX belge parçası dış kaynağa bağlı olamaz.");
  }
  const parts: string[] = target.startsWith("/") ? [] : base.split("/").filter(Boolean);
  for (const part of target.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") { if (!parts.length) throw new Error("DOCX parça yolu geçerli değil."); parts.pop(); }
    else parts.push(part);
  }
  return parts.join("/");
}
function formatted(n: number, format: string): string {
  if (format === "decimal") return String(n);
  if (format === "decimalZero") return String(n).padStart(2, "0");
  if (/^(?:upper|lower)Letter$/.test(format)) {
    if (n < 1) throw new Error("DOCX harfli liste sıfırdan başlayamaz.");
    let text = "";
    for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) text = String.fromCharCode(65 + (k - 1) % 26) + text;
    return format === "lowerLetter" ? text.toLowerCase() : text;
  }
  if (/^(?:upper|lower)Roman$/.test(format)) {
    if (n < 1 || n > 3999) throw new Error("DOCX Roma rakamı sınırı aşıldı.");
    let text = "", remaining = n;
    for (const [number, symbol] of [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
      [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]] as const) {
      while (remaining >= number) { text += symbol; remaining -= number; }
    }
    return format === "lowerRoman" ? text.toLowerCase() : text;
  }
  throw new Error(`DOCX liste biçimi henüz desteklenmiyor: ${format}.`);
}

function wordSymbolMuKoru(document: XMLDocument): number {
  let count = 0;
  for (const run of Array.from(document.getElementsByTagNameNS(W, "r"))) {
    const fonts = child(child(run, "rPr"), "rFonts");
    const font = fonts?.getAttributeNS(W, "ascii") ?? fonts?.getAttributeNS(W, "hAnsi");
    // Legacy Symbol encoding 0x6D is Greek small mu (Unicode U+03BC).
    // Other fonts and unknown private-use characters remain untouched.
    if (font?.toLowerCase() !== "symbol") continue;
    for (const text of Array.from(run.children).filter(e => e.namespaceURI === W && e.localName === "t")) {
      if (text.textContent?.includes("\uf06d")) {
        text.textContent = text.textContent.replace(/\uf06d/g, "μ"); count++;
      }
    }
  }
  return count;
}

function tipografikSimgeleriKoru(document: XMLDocument): number {
  const plain = [..."0123456789+-=()ni"];
  const superscript = new Map(plain.map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ"][i]]));
  const subscript = new Map([..."0123456789+-=()aehijklmnoprstuvx"].map((c, i) =>
    [c, [..."₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ"][i]]));
  const runs = Array.from(document.getElementsByTagNameNS(W, "r"));
  const protectedRuns = new Set<Element>();
  const kindOf = (run: Element) => child(child(run, "rPr"), "vertAlign")?.getAttributeNS(W, "val");
  for (const run of runs) {
    const kind = kindOf(run);
    const map = kind === "superscript" ? superscript : kind === "subscript" ? subscript : null;
    if (!map) continue;
    const content = Array.from(run.getElementsByTagNameNS(W, "t"), t => t.textContent ?? "").join("");
    const unsupported = Array.from(run.children).some(e => e.namespaceURI !== W || !["rPr", "t"].includes(e.localName));
    if (!unsupported && [...content].every(c => map.has(c) || /\s/.test(c))) continue;
    protectedRuns.add(run);
    // Preserve one complete exponent/index across adjacent font/style runs.
    // Converting only its minus sign would split e^(-μx) into two scopes.
    let previous = run.previousElementSibling;
    while (previous?.namespaceURI === W && previous.localName === "r" && kindOf(previous) === kind) {
      protectedRuns.add(previous); previous = previous.previousElementSibling;
    }
    let next = run.nextElementSibling;
    while (next?.namespaceURI === W && next.localName === "r" && kindOf(next) === kind) {
      protectedRuns.add(next); next = next.nextElementSibling;
    }
  }
  let count = 0;
  for (const run of runs) {
    if (protectedRuns.has(run)) continue;
    const align = child(child(run, "rPr"), "vertAlign");
    const kind = align?.getAttributeNS(W, "val");
    const map = kind === "superscript" ? superscript : kind === "subscript" ? subscript : null;
    if (!map) continue;
    const texts = Array.from(run.children).filter(e => e.namespaceURI === W && e.localName === "t");
    const content = texts.map(t => t.textContent ?? "").join("");
    if (!content.trim() || [...content].some(c => !map.has(c) && !/\s/.test(c))) continue;
    for (const text of texts) text.textContent = [...(text.textContent ?? "")].map(c => map.get(c) ?? c).join("");
    align!.remove(); count++;
  }
  return count;
}

export async function docxSoruNumaralariniKoru(buffer: ArrayBuffer): Promise<{ buffer: ArrayBuffer; numaraliParagraf: number; simgeDonusumu: number }> {
  const { zip, texts } = await boundedArchive(buffer);
  const mainPath = relatedPath(texts, "_rels/.rels", "officeDocument", "", "word/document.xml");
  const mainText = texts.get(mainPath);
  if (!mainText) throw new Error("DOCX ana belgesi bulunamadı.");
  const document = xml(mainText);
  const simgeDonusumu = wordSymbolMuKoru(document) + tipografikSimgeleriKoru(document);
  const slash = mainPath.lastIndexOf("/"), base = mainPath.slice(0, slash);
  const rels = base + "/_rels/" + mainPath.slice(slash + 1) + ".rels";
  const numberingPath = relatedPath(texts, rels, "numbering", base, base + "/numbering.xml");
  const numberingText = texts.get(numberingPath);
  if (!numberingText) {
    if (simgeDonusumu) zip.file(mainPath, new XMLSerializer().serializeToString(document));
    return { buffer: simgeDonusumu ? await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }) : buffer,
      numaraliParagraf: 0, simgeDonusumu };
  }
  const numberingDoc = xml(numberingText);
  const abstracts = new Map<string, Map<number, Level>>(), nums = new Map<string, Num>();
  for (const el of Array.from(numberingDoc.getElementsByTagNameNS(W, "abstractNum"))) {
    const levels = new Map<number, Level>();
    for (const entry of Array.from(el.children).filter(e => e.localName === "lvl")) {
      levels.set(integer(entry.getAttributeNS(W, "ilvl"), 0), { format: "decimal", text: "%1.", start: 1,
        restart: null, style: null, ...level(entry) });
    }
    abstracts.set(el.getAttributeNS(W, "abstractNumId") ?? "", levels);
  }
  for (const el of Array.from(numberingDoc.getElementsByTagNameNS(W, "num"))) {
    const overrides = new Map<number, Partial<Level>>();
    for (const entry of Array.from(el.children).filter(e => e.localName === "lvlOverride")) {
      const replacement = child(entry, "lvl");
      const values = replacement ? level(replacement) : {};
      if (child(entry, "startOverride")) values.start = integer(value(entry, "startOverride"), 1);
      overrides.set(integer(entry.getAttributeNS(W, "ilvl"), 0), values);
    }
    nums.set(el.getAttributeNS(W, "numId") ?? "", { abstract: value(el, "abstractNumId") ?? "", overrides });
  }
  const stylesPath = relatedPath(texts, rels, "styles", base, base + "/styles.xml");
  const stylesText = texts.get(stylesPath);
  const styles = new Map<string, { parent: string | null; numbering: Numbering }>();
  let defaultStyle: string | null = null;
  if (stylesText) for (const el of Array.from(xml(stylesText).getElementsByTagNameNS(W, "style"))) {
    const id = el.getAttributeNS(W, "styleId");
    if (!id || el.getAttributeNS(W, "type") !== "paragraph") continue;
    styles.set(id, { parent: value(el, "basedOn"), numbering: readNumbering(child(child(el, "pPr"), "numPr")) });
    if (el.getAttributeNS(W, "default") === "1") defaultStyle = id;
  }
  const counts = new Map<string, Map<number, number>>();
  const active = new Map<string, string>();
  let converted = 0;
  const prefixes = new Map<Element, Element>();
  const paragraphs = Array.from(document.getElementsByTagNameNS(W, "p"));
  if (paragraphs.length > 10000) throw new Error("DOCX çok fazla paragraf içeriyor.");
  for (const paragraph of paragraphs) {
    let pPr = child(paragraph, "pPr");
    const numbering = readNumbering(child(pPr, "numPr"));
    const styleId = value(pPr, "pStyle") ?? defaultStyle;
    let style = styleId;
    const seen = new Set<string>();
    while (style && !seen.has(style)) {
      seen.add(style);
      const inherited = styles.get(style);
      if (!inherited) break;
      numbering.id ??= inherited.numbering.id; numbering.level ??= inherited.numbering.level;
      style = inherited.parent;
    }
    if (numbering.id === null && styleId) {
      const linked = [...nums].flatMap(([id, num]) => [...(abstracts.get(num.abstract) ?? [])]
        .filter(([, spec]) => spec.style === styleId).map(([index]) => ({ id, num, index })));
      const chosen = linked.find(x => active.get(x.num.abstract) === x.id) ?? (linked.length === 1 ? linked[0] : null);
      if (chosen) { numbering.id = chosen.id; numbering.level ??= chosen.index; }
    }
    if (numbering.id === null || numbering.id === "0") continue;
    const num = nums.get(numbering.id);
    if (!num) throw new Error("DOCX liste tanımı bulunamadı.");
    const index = numbering.level ?? 0;
    if (index > 8) throw new Error("DOCX liste derinliği sınırı aşıldı.");
    const levels = abstracts.get(num.abstract);
    const getLevel = (i: number): Level => {
      const spec = levels?.get(i);
      if (!spec) throw new Error("DOCX liste seviyesi bulunamadı.");
      return { ...spec, ...num.overrides.get(i) };
    };
    const spec = getLevel(index);
    if (spec.format === "bullet" || spec.format === "none") continue;
    active.set(num.abstract, numbering.id);
    const counter = counts.get(numbering.id) ?? new Map<number, number>();
    const next = counter.has(index) ? counter.get(index)! + 1 : spec.start;
    if (next > 999999) throw new Error("DOCX liste sayacı sınırı aşıldı.");
    counter.set(index, next);
    for (const deeper of [...counter.keys()].filter(i => i > index)) {
      const restart = getLevel(deeper).restart;
      if (restart !== 0 && (restart === null || index < restart)) counter.delete(deeper);
    }
    counts.set(numbering.id, counter);
    const prefix = spec.text.replace(/%([1-9])/g, (_match, number: string) => {
      const i = Number(number) - 1, ancestor = getLevel(i);
      return formatted(counter.get(i) ?? ancestor.start, ancestor.format);
    });
    if (!prefix.trim() || prefix.length > 100) throw new Error("DOCX liste etiketi okunamadı.");
    if (!pPr) { pPr = document.createElementNS(W, "w:pPr"); paragraph.insertBefore(pPr, paragraph.firstChild); }
    child(pPr, "numPr")?.remove();
    const off = document.createElementNS(W, "w:numPr");
    for (const name of ["ilvl", "numId"]) {
      const node = document.createElementNS(W, "w:" + name); node.setAttributeNS(W, "w:val", "0"); off.appendChild(node);
    }
    pPr.appendChild(off);
    const run = document.createElementNS(W, "w:r"), text = document.createElementNS(W, "w:t");
    text.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
    text.textContent = prefix + " "; run.appendChild(text);
    paragraph.insertBefore(run, pPr.nextSibling);
    prefixes.set(paragraph, run);
    converted++;
  }
  if (!converted && !simgeDonusumu) return { buffer, numaraliParagraf: 0, simgeDonusumu: 0 };
  if (converted) wordSutunlariniSirala(document, prefixes);
  zip.file(mainPath, new XMLSerializer().serializeToString(document));
  return { buffer: await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" }), numaraliParagraf: converted, simgeDonusumu };
}
