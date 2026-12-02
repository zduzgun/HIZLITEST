import { kacisla } from "../guvenli-html";
import { inlineSiklar, sikHarfi, soruNo } from "./soru-parse";

// Source identity stays attached to every fragment; descendants are consumed once.
export interface BelgeParcasi {
  kaynak: Element;
  sahip: Element | null;
  tip: "metin" | "tablo" | "baslik";
  metin: string;
  html: string;
  gorseller: string[];
  engeller: string[];
  notlar: string[];
  tabloSayisi: number;
  liste?: { kaynak: Element; index: number; sayi: number; belirsizNumara: boolean; hamMetin: string; altListe: boolean };
}
function safeSpan(value: string | null): string {
  return value && /^[1-9]\d{0,2}$/.test(value) ? value : "1";
}
function embeddedImage(src: string): boolean {
  return /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(src);
}
const removed = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);
const supported = new Set(["P", "BR", "STRONG", "B", "U", "EM", "I", "SUP", "SUB", "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TD", "TH"]);
const unsupported = new Set(["SVG", "MATH", "OBJECT", "EMBED", "VIDEO", "AUDIO", "IFRAME", "CANVAS"]);
export function desteklenmeyenIcerikEtiketi(tagName: string): boolean {
  const tag = tagName.toUpperCase();
  // Word's paragraph marker is a transparent wrapper. Its children still
  // pass through the same text, image and unsupported-content checks.
  return unsupported.has(tag) || (tag.includes(":") && tag !== "O:P");
}
function empty(kaynak: Element, sahip: Element | null, tip: BelgeParcasi["tip"] = "metin"): BelgeParcasi {
  return { kaynak, sahip, tip, metin: "", html: "", gorseller: [], engeller: [], notlar: [], tabloSayisi: 0 };
}
function append(to: BelgeParcasi, from: BelgeParcasi) {
  to.metin += from.metin; to.html += from.html;
  to.gorseller.push(...from.gorseller); to.engeller.push(...from.engeller); to.notlar.push(...from.notlar);
  to.tabloSayisi += from.tabloSayisi;
}
function safeNode(node: Node, source: Element, owner: Element | null): BelgeParcasi {
  const out = empty(source, owner);
  if (node.nodeType === 3) { out.metin = node.textContent ?? ""; out.html = kacisla(out.metin); return out; }
  if (node.nodeType !== 1) return out;
  const el = node as Element;
  if (removed.has(el.tagName)) return out;
  if (el.tagName === "IMG") {
    const src = el.getAttribute("src") ?? "";
    if (embeddedImage(src)) {
      out.html = `<img src="${kacisla(src)}" alt="${kacisla(el.getAttribute("alt") ?? "soru görseli")}">`;
      out.gorseller.push(src);
    } else out.engeller.push("Görsel kayıp veya desteklenmiyor; resimleri korumak için .docx yükleyin.");
    return out;
  }
  if (desteklenmeyenIcerikEtiketi(el.tagName)) out.engeller.push(`Desteklenmeyen içerik: ${el.tagName.toLowerCase()}.`);
  for (const child of Array.from(el.childNodes)) append(out, safeNode(child, source, owner));
  if (el.tagName === "SUP" || el.tagName === "SUB") {
    out.metin = `${el.tagName === "SUP" ? "^" : "_"}(${out.metin})`;
    if (out.gorseller.length || out.tabloSayisi) out.engeller.push("Desteklenmeyen içerik: üst/alt simge içinde görsel veya tablo.");
    if (el.querySelector("sup, sub")) out.engeller.push("Desteklenmeyen içerik: iç içe üst/alt simge kapsamı.");
  }
  if (el.tagName === "BR") out.metin = "\n";
  else if (["P", "TR", "DIV", "LI"].includes(el.tagName)) out.metin += "\n";
  else if (["TD", "TH"].includes(el.tagName)) out.metin += "\t";
  if (el.tagName === "TABLE") out.tabloSayisi++;
  if (supported.has(el.tagName)) {
    const tag = el.tagName.toLowerCase();
    const attrs = ["TD", "TH"].includes(el.tagName)
      ? ["colspan", "rowspan"].filter((a) => el.hasAttribute(a)).map((a) => ` ${a}="${safeSpan(el.getAttribute(a))}"`).join("") : "";
    out.html = tag === "br" ? "<br>" : `<${tag}${attrs}>${out.html}</${tag}>`;
  }
  return out;
}
function inlineParts(node: Node, source: Element, owner: Element | null): (BelgeParcasi | null)[] {
  if (node.nodeType !== 1) return [safeNode(node, source, owner)];
  const el = node as Element;
  if (removed.has(el.tagName)) return [];
  if (el.tagName === "BR") return [null];
  if (el.tagName === "TABLE") { const p = safeNode(el, source, owner); p.tip = "tablo"; return [null, p, null]; }
  if (["IMG", "SUP", "SUB"].includes(el.tagName) || desteklenmeyenIcerikEtiketi(el.tagName)) return [safeNode(el, source, owner)];
  const parts = Array.from(el.childNodes).flatMap((child) => inlineParts(child, source, owner));
  if (["STRONG", "B", "U", "EM", "I"].includes(el.tagName)) {
    const tag = el.tagName.toLowerCase();
    for (const p of parts) if (p && p.tip !== "tablo") p.html = `<${tag}>${p.html}</${tag}>`;
  }
  return ["P", "DIV", "LI"].includes(el.tagName) ? [null, ...parts, null] : parts;
}
function fragments(el: Element, owner: Element | null): BelgeParcasi[] {
  const result: BelgeParcasi[] = [];
  const type = /^H[1-6]$/.test(el.tagName) ? "baslik" : "metin";
  let cur = empty(el, owner, type);
  const flush = () => {
    cur.metin = cur.metin.trim();
    // Formatting around Word's non-breaking spaces is not question content.
    // Empty media/unsupported objects remain observable through their evidence.
    if (cur.metin || cur.gorseller.length || cur.tabloSayisi || cur.engeller.length) result.push(cur);
    cur = empty(el, owner, type);
  };
  for (const p of inlineParts(el, el, owner)) {
    if (!p) flush();
    else if (p.tip === "tablo") { flush(); result.push(p); }
    else append(cur, p);
  }
  flush(); return result;
}
function rowCells(row: HTMLTableRowElement): Element[] {
  return Array.from(row.cells).filter((c) => {
    const p = safeNode(c, c, null);
    return p.metin.trim() || p.gorseller.length || p.tabloSayisi || p.engeller.length;
  });
}
function withoutNestedText(el: Element): string {
  const clone = el.cloneNode(true) as Element;
  for (const t of Array.from(clone.querySelectorAll("table"))) t.remove();
  return safeNode(clone, el, null).metin.trim();
}
function bareChoiceSequence(markers: string[], index: number): boolean {
  return markers[index] === "A" && ["B", "C", "D", "E"].every((letter, offset) => {
    const marker = markers[index + offset + 1] ?? "";
    return /^[B-E][).:-]?$/.test(marker) && marker[0] === letter;
  });
}
function layoutTable(table: HTMLTableElement, followsQuestionMarker = false): boolean {
  const rows = Array.from(table.rows).map((r) => rowCells(r).map(withoutNestedText));
  const texts = rows.flat();
  const hasNumber = texts.some((t) => soruNo(t.split("\n")[0]) !== null);
  const lines = texts.flatMap((t) => t.split("\n")).map((t) => t.trim());
  const labels = lines.filter((t) => sikHarfi(t));
  const markers = rows.map((cells) => cells[0] ?? "");
  const bareChoices = markers.some((_, i) => bareChoiceSequence(markers, i));
  // Numeric measurements and punctuation do not establish question ownership.
  return (hasNumber || (followsQuestionMarker && lines.some(t => t.includes("?"))))
    && (labels.length >= 2 || bareChoices || lines.some((t) => inlineSiklar(t)));
}

// A text-only A–E matrix is distinct from a data table. Retain its complete
// sanitized table in the stem; each choice also carries all cells in its row.
export function tabloSecenekleri(part: BelgeParcasi): string[] | null {
  if (part.tip !== "tablo" || part.gorseller.length || part.engeller.length) return null;
  const table = new DOMParser().parseFromString(part.html, "text/html").querySelector("table");
  if (!table || table.querySelector("table")) return null;
  const rows = Array.from(table.rows);
  const first = rows.findIndex(row => sikHarfi(row.cells[0]?.textContent?.trim() ?? "")?.idx === 0);
  if (first < 0 || first > 2 || rows.length !== first + 5) return null;
  const options: string[] = [];
  for (const [index, row] of rows.slice(first).entries()) {
    if (Array.from(row.cells).some(cell => cell.rowSpan !== 1 || cell.colSpan !== 1)) return null;
    const cells = Array.from(row.cells, cell => safeNode(cell, cell, null).metin.trim().replace(/\s+/g, " "));
    const mark = sikHarfi(cells[0] ?? "");
    if (!mark || mark.idx !== index) return null;
    const text = [mark.metin, ...cells.slice(1)].filter(Boolean).join(" · ");
    if (!text) return null;
    options.push(text);
  }
  return options;
}
function listeTipi(el: Element): string {
  const attr = el.getAttribute("type");
  if (attr) return attr;
  const style = el.getAttribute("style") ?? "";
  if (/lower-alpha|lower-latin/i.test(style)) return "a";
  if (/upper-alpha|upper-latin/i.test(style)) return "A";
  if (/upper-roman/i.test(style)) return "I";
  if (/lower-roman/i.test(style)) return "i";
  return "1";
}
function roman(n: number): string {
  return n <= 10 ? ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] : String(n);
}
export function belgeyiNormallestir(body: Element): BelgeParcasi[] {
  const result: BelgeParcasi[] = [];
  const walk = (node: Node, owner: Element | null) => {
    if (node.nodeType === 3) { if (node.textContent?.trim()) result.push(safeNode(node, node.parentElement ?? body, owner)); return; }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (removed.has(el.tagName)) return;
    if (el.tagName === "TABLE") {
      const table = el as HTMLTableElement;
      const previous = result.at(-1);
      const followsQuestionMarker = !!previous && soruNo(previous.metin)?.kok === "";
      if (!layoutTable(table, followsQuestionMarker)) { const p = safeNode(el, el, owner); p.tip = "tablo"; result.push(p); return; }
      const rows = Array.from(table.rows);
      const markers = rows.map((r) => rowCells(r).map(withoutNestedText)[0] ?? "");
      const bareLabels = new Set<number>();
      markers.forEach((_, i) => {
        if (bareChoiceSequence(markers, i)) {
          for (let j = 0; j < 5; j++) bareLabels.add(i + j);
        }
      });
      for (const [rowIndex, row] of rows.entries()) {
        const cells = rowCells(row);
        const firstText = cells[0] ? withoutNestedText(cells[0]) : "";
        const bare = /^[A-E]$/.test(firstText) && bareLabels.has(rowIndex);
        const separate = /^(?:\d{1,3}\s*[).:-]|\(?[A-F]\s*[).:-])$/.test(firstText) || bare;
        const cellParts = cells.map((c) => fragments(c, table));
        let parts = cellParts.flat();
        if (separate && cells.length > 1) {
          const markers = cellParts[0];
          const contentParts = cellParts.slice(1).flat();
          const content = contentParts.find((p) => p.tip === "metin");
          if (markers.length && content) {
            const label = bare ? `${firstText})` : firstText;
            content.metin = `${label} ${content.metin}`;
            content.html = `${markers.map((p) => p.html).join(" ")} ${content.html}`;
            for (const marker of markers) {
              content.gorseller.push(...marker.gorseller); content.engeller.push(...marker.engeller);
              content.notlar.push(...marker.notlar); content.tabloSayisi += marker.tabloSayisi;
            }
            parts = contentParts;
            if (bare) content.notlar.push(`Çıplak ${firstText} etiketi tutarlı A–E hücreleriyle normalleştirildi.`);
          }
        }
        result.push(...parts);
      }
      return;
    }
    if (el.tagName === "OL" || el.tagName === "UL") {
      const items = Array.from(el.children).filter((c) => c.tagName === "LI");
      if (items.length === 1 && items[0].querySelector(":scope > ol, :scope > ul")) {
        for (const c of Array.from(items[0].childNodes)) walk(c, owner); return;
      }
      const type = listeTipi(el);
      const start = Number(el.getAttribute("start") ?? "1");
      items.forEach((li, i) => {
        const nested = Array.from(li.querySelectorAll(":scope > ol, :scope > ul"));
        const clone = li.cloneNode(true) as Element;
        for (const list of Array.from(clone.querySelectorAll(":scope > ol, :scope > ul"))) list.remove();
        const parts = fragments(clone, owner); const first = parts.find((p) => p.tip === "metin");
        const implicit = (el.tagName === "OL" && !el.hasAttribute("type") && !el.hasAttribute("start") && !el.hasAttribute("style"))
          || el.tagName === "UL";
        for (const p of parts) {
          p.kaynak = li;
          p.liste = { kaynak: el, index: i, sayi: items.length, belirsizNumara: implicit, hamMetin: p.metin, altListe: nested.length > 0 };
        }
        if (el.tagName === "OL" && first && !sikHarfi(first.metin) && !soruNo(first.metin)) {
          const n = (Number.isInteger(start) && start > 0 ? start : 1) + i;
          const prefix = /^(a|A)$/.test(type) ? `${String.fromCharCode(64 + n)})` : /^(i|I)$/.test(type) ? `${roman(n)}.` : `${n}.`;
          first.metin = `${prefix} ${first.metin}`; first.html = `${kacisla(prefix)} ${first.html}`;
        }
        result.push(...parts);
        for (const list of nested) walk(list, owner);
      }); return;
    }
    if (["P", "LI", "IMG"].includes(el.tagName) || unsupported.has(el.tagName.toUpperCase()) || el.tagName.includes(":") || /^H[1-6]$/.test(el.tagName)) result.push(...fragments(el, owner));
    else for (const child of Array.from(el.childNodes)) walk(child, owner);
  };
  for (const child of Array.from(body.childNodes)) walk(child, null);
  return result;
}
