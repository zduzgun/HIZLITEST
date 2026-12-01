// Synthetic documents only. No institutional exam content belongs in fixtures.
import { strToU8, zipSync } from "fflate";

export const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
export function xmlText(s: string): string {
  const doc = new DOMParser().parseFromString('<fixture/>', 'application/xml');
  return new XMLSerializer().serializeToString(doc.createTextNode(s));
}
export function wordP(text: string, properties = "") {
  return `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ""}<w:r><w:t>${xmlText(text)}</w:t></w:r></w:p>`;
}
export const wordNum = (id: number, level = 0) => `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${id}"/></w:numPr>`;
export function wordLevel(index: number, format: string, text: string, extra = "") {
  return `<w:lvl w:ilvl="${index}"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/>${extra}</w:lvl>`;
}
export function numberedDocx(body: string, numbering = "", styles = "", extras: Record<string, string | Uint8Array> = {}) {
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    "_rels/.rels": strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="doc" Type="${REL_NS}/officeDocument" Target="word/document.xml"/></Relationships>`),
    "word/document.xml": strToU8(`<w:document xmlns:w="${WORD_NS}"><w:body>${body}</w:body></w:document>`),
  };
  if (numbering) files["word/numbering.xml"] = strToU8(`<w:numbering xmlns:w="${WORD_NS}">${numbering}</w:numbering>`);
  if (styles) files["word/styles.xml"] = strToU8(`<w:styles xmlns:w="${WORD_NS}">${styles}</w:styles>`);
  for (const [name, value] of Object.entries(extras)) files[name] = typeof value === "string" ? strToU8(value) : value;
  const bytes = zipSync(files);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
export const basicNumbering = `<w:abstractNum w:abstractNumId="1">${wordLevel(0, "decimal", "%1.")}${wordLevel(1, "upperLetter", "%2)")}${wordLevel(2, "upperRoman", "%3.")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>`;

export const wordColumnBreak = '<w:p><w:r><w:br w:type="column"/></w:r></w:p>';
export function wordSection(widths: number[], continuous = false): string {
  return wordP('', `<w:sectPr>${continuous ? '<w:type w:val="continuous"/>' : ''}<w:pgSz w:w="10000" w:h="16000"/>`
    + '<w:pgMar w:left="0" w:right="0"/><w:cols w:num="' + widths.length + '" w:equalWidth="0">'
    + widths.map(w => `<w:col w:w="${w}" w:space="0"/>`).join('') + '</w:cols></w:sectPr>');
}
export const syntheticChoices = (last = 'Beş.') => ['Bir.', 'İki.', 'Üç.', 'Dört.', last]
  .map((t, i) => wordP(`${String.fromCharCode(65 + i)}) ${t}`, '<w:ind w:left="500"/>')).join('');
// The printed order is 1,2 in the left lane and 3,4 in the right. XML stores
// each horizontal band first. A number-only gutter and an E continuation make
// this a realistic section boundary, with no private exam content.
export function columnContinuationDocx(): ArrayBuffer {
  const numbering = basicNumbering + '<w:num w:numId="3"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="3"/></w:lvlOverride></w:num>';
  const lead = wordP('', wordNum(1)) + wordColumnBreak + wordP('I. İlk koşul') + wordP('II. İkinci koşul')
    + wordP('Hangi birleşim uygundur?') + syntheticChoices() + wordColumnBreak + wordP('Sağ kök?', wordNum(3)) + syntheticChoices('Bölünmüş şık');
  const tail = wordP('Sol alt kök?', wordNum(1)) + syntheticChoices() + wordColumnBreak
    + wordP('devamı tamamlanır.', '<w:ind w:left="500"/>') + wordP('Son kök?', wordNum(3)) + syntheticChoices();
  return numberedDocx(lead + wordSection([300, 4700, 5000]) + tail + wordSection([5000, 5000], true), numbering);
}
