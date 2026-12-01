import { inlineSiklar, soruNo } from "./soru-parse";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const NS_XML = "http://www.w3.org/XML/1998/namespace";
const TOLERANCE = 24; // A little over one point; converted Word column edges can differ by a twip.
type Column = { x: number; width: number; blocks: Element[] };
type Section = { blocks: Element[]; properties: Element };
type Fragment = { section: number; column: Column; blocks: Element[] };

function child(el: Element | null, name: string): Element | null {
  return el ? Array.from(el.children).find(x => x.namespaceURI === W && x.localName === name) ?? null : null;
}
function val(el: Element | null, name: string): string | null { return el?.getAttributeNS(W, name) ?? null; }
function number(raw: string | null): number | null { return raw !== null && /^\d{1,6}$/.test(raw) ? Number(raw) : null; }
function text(el: Element): string {
  if (el.namespaceURI === W && el.localName === "t") return el.textContent ?? "";
  if (el.namespaceURI === W && el.localName === "tab") return "\t";
  if (el.namespaceURI === W && el.localName === "br") return "\n";
  return Array.from(el.children, text).join("");
}
function media(el: Element): boolean {
  return ["drawing", "pict", "object", "fldChar", "instrText", "footnoteReference", "endnoteReference"]
    .some(name => el.getElementsByTagNameNS(W, name).length > 0)
    || Array.from(el.getElementsByTagName("*")).some(x => x.namespaceURI !== W);
}
function meaningful(el: Element): boolean { return !!text(el).trim() || el.localName !== "p" || media(el); }
function columnBreaks(el: Element): Element[] {
  return Array.from(el.getElementsByTagNameNS(W, "br")).filter(x => val(x, "type") === "column");
}
function leadingBreak(el: Element, prefix: Element | undefined, br: Element): boolean {
  let seen = false, visible = false;
  const walk = (node: Element) => {
    if (seen || node === prefix) return;
    if (node === br) { seen = true; return; }
    if (node.namespaceURI === W && ((node.localName === "t" && node.textContent?.trim())
      || ["drawing", "pict", "object", "fldChar", "instrText"].includes(node.localName))) visible = true;
    for (const c of Array.from(node.children)) walk(c);
  };
  walk(el);
  return seen && !visible;
}

function columns(section: Section, prefixes: Map<Element, Element>): Column[] | null {
  const props = section.properties, cols = child(props, "cols");
  if (child(props, "bidi") || val(cols, "rtl") === "1") return null;
  const count = number(val(cols, "num")) ?? 1;
  const page = child(props, "pgSz"), margin = child(props, "pgMar");
  const left = number(val(margin, "left")), right = number(val(margin, "right")), pageWidth = number(val(page, "w"));
  if (count < 2 || count > 8 || left === null || right === null || pageWidth === null) return null;
  const declared = Array.from(cols?.children ?? []).filter(x => x.namespaceURI === W && x.localName === "col");
  const gap = number(val(cols, "space")) ?? 720;
  const available = pageWidth - left - right - (number(val(margin, "gutter")) ?? 0);
  const equalWidth = (available - gap * (count - 1)) / count;
  if (declared.length !== 0 && declared.length !== count) return null;
  let x = left;
  const result: Column[] = [];
  for (let i = 0; i < count; i++) {
    const width = declared.length ? number(val(declared[i], "w")) : equalWidth;
    const space = declared.length ? number(val(declared[i], "space")) ?? 0 : gap;
    if (width === null || width < 100 || width > available || space > 2000) return null;
    result.push({ x, width, blocks: [] }); x += width + (i < count - 1 ? space : 0);
  }
  if (Math.abs(x - left - available) > TOLERANCE) return null;
  let index = 0;
  for (const [blockIndex, block] of section.blocks.entries()) {
    if (block.namespaceURI !== W || !["p", "tbl"].includes(block.localName)) return null;
    const pageBreak = child(child(block, "pPr"), "pageBreakBefore");
    if (pageBreak && val(pageBreak, "val") !== "0") return null;
    if (block.getElementsByTagNameNS(W, "lastRenderedPageBreak").length
      && (blockIndex !== 0 || val(child(props, "type"), "val") === "continuous")) return null;
    if (Array.from(block.getElementsByTagNameNS(W, "br")).some(b => val(b, "type") === "page")) return null;
    const breaks = columnBreaks(block);
    if (breaks.length) {
      if (block.localName !== "p" || breaks.length !== 1 || !leadingBreak(block, prefixes.get(block), breaks[0])) return null;
      if (++index >= count) return null;
    }
    result[index].blocks.push(block);
  }
  // Natural page/column wrapping has no reliable source coordinates. Reflow
  // only complete, explicitly separated column sets, never inferred wrapping.
  return index === count - 1 ? result : null;
}

function choiceRun(s: string, expected: number): number {
  const run = inlineSiklar(s, expected);
  if (run && !run.stem) return run.opts.length;
  const mark = s.match(/^\(?\s*([A-E])\s*[).:\-]\s*\S/i);
  return mark && mark[1].toUpperCase().charCodeAt(0) - 65 === expected ? 1 : 0;
}
function romanStarts(blocks: Element[]): number[] {
  const starts: number[] = [];
  let numberedOwner = false, numberedChoices = 0;
  for (let i = 0; i < blocks.length; i++) {
    const first = text(blocks[i]).trim();
    if (soruNo(first)) { numberedOwner = true; numberedChoices = 0; continue; }
    if (numberedOwner) {
      numberedChoices += choiceRun(first, numberedChoices);
      if (numberedChoices === 5) numberedOwner = false;
      continue;
    }
    if (!/^I\s*[).:\-]\s+\S/.test(first)) continue;
    let question = false, choices = 0, secondRoman = false;
    for (let j = i; j < blocks.length; j++) {
      const block = blocks[j], s = text(block).trim();
      if (!s) continue;
      if (block.localName !== "p" || media(block) || soruNo(s)) break;
      if (j > i && /^I\s*[).:\-]\s+\S/.test(s)) break;
      secondRoman ||= /^II\s*[).:\-]\s+\S/.test(s);
      const found = choiceRun(s, choices);
      if (found) choices += found;
      else if (choices) break;
      else question ||= s.includes("?");
      if (choices === 5) { if (question && secondRoman) starts.push(i); i = j; break; }
    }
  }
  return starts;
}

function labelColumn(col: Column, body: Column): Element[] | null {
  const labels = col.blocks.filter(meaningful);
  if (!labels.length || labels.some(p => p.localName !== "p" || media(p) || !/^\d{1,3}\s*[).:\-]$/.test(text(p).trim()))) return null;
  const starts = romanStarts(body.blocks);
  if (starts.length !== labels.length) return null;
  const out = [...body.blocks];
  for (let i = starts.length - 1; i >= 0; i--) out.splice(starts[i], 0, labels[i]);
  // Retain blank paragraphs too. Only their purely visual spacing is irrelevant
  // to the question stream; every content-bearing block keeps its original node.
  out.unshift(...col.blocks.filter(p => !meaningful(p)));
  return out;
}

function plan(group: Section[], prefixes: Map<Element, Element>): { ordered: Element[]; joins: [Element, Element][] } | null {
  const sets = group.map(s => columns(s, prefixes));
  if (sets.some(s => !s)) return null;
  const all = sets as Column[][];
  const wide = all.map(set => set.filter(c => c.width >= 2000));
  const reference = wide.reduce((a, b) => b.reduce((sum, c) => sum + c.width, 0) > a.reduce((sum, c) => sum + c.width, 0) ? b : a);
  if (reference.length < 2 || reference.length > 4 || wide.some(s => s.length !== reference.length)) return null;
  const lanes: Fragment[][] = reference.map(() => []);
  for (const [section, set] of all.entries()) {
    for (const [index, col] of set.entries()) {
      if (col.width < 2000) {
        if (col.width > 800 || !set[index + 1] || set[index + 1].width < 2000) return null;
        continue;
      }
      const lane = reference.findIndex(r => Math.abs(r.x + r.width - col.x - col.width) <= TOLERANCE
        && col.x >= r.x - TOLERANCE && col.width >= r.width * 0.75);
      if (lane < 0 || lanes[lane].some(f => f.section === section)) return null;
      const narrow = index > 0 && set[index - 1].width <= 800 ? set[index - 1] : null;
      const blocks = narrow ? labelColumn(narrow, col) : [...col.blocks];
      if (!blocks) return null;
      lanes[lane].push({ section, column: col, blocks });
    }
  }
  const ordered: Element[] = [], joins: [Element, Element][] = [];
  for (const lane of lanes) {
    let previous: { block: Element; x: number; section: number; content: string } | null = null;
    for (const fragment of lane) {
      const firstIndex = fragment.blocks.findIndex(meaningful);
      const first = fragment.blocks[firstIndex];
      const following = fragment.blocks.slice(firstIndex + 1).find(meaningful);
      for (const block of fragment.blocks) {
        const s = text(block).trim();
        const indent = number(val(child(child(block, "pPr"), "ind"), "left"));
        const x = indent === null ? null : fragment.column.x + indent;
        const previousChoice = previous ? previous.content.match(/^([A-E])\s*[).:\-]\s*\S/) : null;
        const sequence = previousChoice && (previousChoice[1] === "E"
          ? /[.!]$/.test(s) && (!following || !!soruNo(text(following).trim()))
          : !!following && choiceRun(text(following).trim(), previousChoice[1].charCodeAt(0) - 64) > 0);
        if (block === first && previous && fragment.section === previous.section + 1
          && block.localName === "p" && previous.block.localName === "p" && !media(block) && !media(previous.block)
          && !prefixes.has(block) && /^\p{Ll}/u.test(s) && !s.includes("?") && !/[.!?;:]$/.test(previous.content) && sequence
          && x !== null && Math.abs(x - previous.x) <= TOLERANCE) {
          joins.push([previous.block, block]);
          previous = { block: previous.block, x: previous.x, section: fragment.section, content: previous.content + ' ' + s };
          continue;
        } else ordered.push(block);
        if (meaningful(block)) previous = { block, x: x ?? -100000, section: fragment.section, content: s };
      }
    }
  }
  const originals = group.flatMap(g => g.blocks);
  const planned = [...ordered, ...joins.map(([, continuation]) => continuation)];
  const preserved = new Set(planned);
  if (planned.length !== originals.length || preserved.size !== originals.length || originals.some(p => !preserved.has(p))) return null;
  return { ordered, joins };
}

/** Restore reading order only where Word records explicit continuous sections,
 * complete column breaks and compatible column edges. No document names,
 * question numbers, medical words or inferred font wrapping participate. */
export function wordSutunlariniSirala(doc: XMLDocument, prefixes: Map<Element, Element>): number {
  const body = doc.getElementsByTagNameNS(W, "body")[0];
  if (!body) return 0;
  const sections: Section[] = [];
  let blocks: Element[] = [];
  for (const block of Array.from(body.children)) {
    if (block.namespaceURI === W && block.localName === "sectPr") { sections.push({ blocks, properties: block }); blocks = []; continue; }
    blocks.push(block);
    const properties = child(child(block, "pPr"), "sectPr");
    if (properties) { sections.push({ blocks, properties }); blocks = []; }
  }
  if (blocks.length) return 0;
  const groups: Section[][] = [];
  for (const section of sections) {
    if (val(child(section.properties, "type"), "val") === "continuous" && groups.length) groups.at(-1)!.push(section);
    else groups.push([section]);
  }
  let changes = 0;
  for (const group of groups) {
    if (group.length < 2) continue;
    const result = plan(group, prefixes);
    if (!result) continue;
    const original = group.flatMap(s => s.blocks);
    if (!result.joins.length && original.every((p, i) => p === result.ordered[i])) continue;
    const anchor = original[0], marker = doc.createComment("Word reading order");
    body.insertBefore(marker, anchor);
    for (const [previous, continuation] of result.joins) {
      const run = doc.createElementNS(W, "w:r"), space = doc.createElementNS(W, "w:t");
      space.setAttributeNS(NS_XML, "xml:space", "preserve"); space.textContent = " "; run.appendChild(space); previous.appendChild(run);
      for (const node of Array.from(continuation.childNodes)) if (node.nodeType !== 1 || (node as Element).localName !== "pPr") previous.appendChild(node);
      continuation.remove();
    }
    for (const block of result.ordered) {
      // Column breaks described placement in the source, not a sentence break.
      for (const br of columnBreaks(block)) br.remove();
      body.insertBefore(block, marker);
    }
    marker.remove(); changes++;
  }
  return changes;
}
