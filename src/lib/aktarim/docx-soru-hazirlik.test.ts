import assert from "node:assert/strict";
import { afterAll as after, test } from "vitest";
import { JSDOM } from "jsdom";
import JSZip from "jszip";
import { docxSoruNumaralariniKoru } from "./docx-soru-hazirlik";
import { basicNumbering, numberedDocx, WORD_NS, wordLevel, wordNum, wordP } from "./test-docx-fixture";

const dom = new JSDOM("");
globalThis.DOMParser = dom.window.DOMParser;
globalThis.XMLSerializer = dom.window.XMLSerializer;
after(() => dom.window.close());
async function texts(buffer: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buffer);
  const xml = await zip.file("word/document.xml")!.async("string");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return { zip, xml, paragraphs: Array.from(doc.getElementsByTagNameNS(WORD_NS, "p"), p =>
    Array.from(p.getElementsByTagNameNS(WORD_NS, "t"), t => t.textContent).join("")) };
}

test("otomatik soru, şık ve Roma alt maddeleri doğru sayaçlarla korunur; şıklar yeniden A'dan başlar", async () => {
  const body = wordP("İlk kök?", wordNum(1)) + wordP("Öncül", wordNum(1, 2))
    + ["Bir", "İki", "Üç", "Dört", "Beş"].map(t => wordP(t, wordNum(1, 1))).join("")
    + wordP("İkinci kök?", wordNum(1)) + wordP("Yeni şık", wordNum(1, 1));
  const input = numberedDocx(body, basicNumbering);
  const before = new Uint8Array(input).slice();
  const result = await docxSoruNumaralariniKoru(input);
  assert.equal(result.numaraliParagraf, 9);
  assert.deepEqual((await texts(result.buffer)).paragraphs,
    ["1. İlk kök?", "I. Öncül", "A) Bir", "B) İki", "C) Üç", "D) Dört", "E) Beş", "2. İkinci kök?", "A) Yeni şık"]);
  assert.deepEqual(new Uint8Array(input), before);
  assert.match((await texts(result.buffer)).xml, /w:numId w:val="0"/);
});

test("başlık stili, basedOn ve numId/ilvl kalıtımı görünmeyen numarayı kaybetmez", async () => {
  const styles = '<w:style w:type="paragraph" w:styleId="Base"><w:pPr>' + wordNum(1) + '</w:pPr></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Heading"><w:name w:val="heading 2"/><w:basedOn w:val="Base"/></w:style>';
  const r = await docxSoruNumaralariniKoru(numberedDocx(wordP("Başlık kökü?", '<w:pStyle w:val="Heading"/>'), basicNumbering, styles));
  assert.deepEqual((await texts(r.buffer)).paragraphs, ["1. Başlık kökü?"]);
});

test("numaralama pStyle bağı, aktif liste ve 16/26 başlangıç geçersiz kılmaları korunur", async () => {
  const numbering = `<w:abstractNum w:abstractNumId="1">${wordLevel(0, "decimal", "%1.", '<w:pStyle w:val="Question"/>')}</w:abstractNum>`
    + [16, 26].map(n => `<w:num w:numId="${n}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="${n}"/></w:lvlOverride></w:num>`).join("");
  const r = await docxSoruNumaralariniKoru(numberedDocx(wordP("Bir", wordNum(16)) + wordP("İki", '<w:pStyle w:val="Question"/>')
    + wordP("Üç", wordNum(26)) + wordP("Dört", '<w:pStyle w:val="Question"/>'), numbering));
  assert.deepEqual((await texts(r.buffer)).paragraphs, ["16. Bir", "17. İki", "26. Üç", "27. Dört"]);
});

for (const [format, expected] of [["decimalZero", "01"], ["lowerLetter", "a"], ["upperLetter", "A"], ["lowerRoman", "i"], ["upperRoman", "I"]]) {
  test(`Word liste biçimi kaybolmaz: ${format}`, async () => {
    const nums = `<w:abstractNum w:abstractNumId="2">${wordLevel(0, format, "%1)")}</w:abstractNum><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>`;
    const r = await docxSoruNumaralariniKoru(numberedDocx(wordP("Örnek", wordNum(2)), nums));
    assert.deepEqual((await texts(r.buffer)).paragraphs, [`${expected}) Örnek`]);
  });
}

test("lvlRestart=0 alt listeyi sürdürür; numId=0 stilden gelen numarayı kapatır", async () => {
  const numbering = basicNumbering.replace('<w:lvl w:ilvl="1">', '<w:lvl w:ilvl="1"><w:lvlRestart w:val="0"/>');
  const styles = '<w:style w:type="paragraph" w:styleId="List"><w:pPr>' + wordNum(1) + '</w:pPr></w:style>';
  const body = wordP("Kök", wordNum(1)) + wordP("Şık", wordNum(1, 1)) + wordP("Kök", wordNum(1)) + wordP("Şık", wordNum(1, 1))
    + wordP("Elle 99.", '<w:pStyle w:val="List"/>' + wordNum(0));
  assert.deepEqual((await texts((await docxSoruNumaralariniKoru(numberedDocx(body, numbering, styles))).buffer)).paragraphs,
    ["1. Kök", "A) Şık", "2. Kök", "B) Şık", "Elle 99."]);
});

test("elle numaralı ve madde imli belgeler değişmeden kalır; stil döngüsü sonlanır", async () => {
  const styles = '<w:style w:type="paragraph" w:styleId="A"><w:basedOn w:val="B"/></w:style><w:style w:type="paragraph" w:styleId="B"><w:basedOn w:val="A"/></w:style>';
  const input = numberedDocx(wordP("1. Elle soru?", '<w:pStyle w:val="A"/>') + wordP("Öncül", wordNum(1)), basicNumbering.replace('w:val="decimal"', 'w:val="bullet"'), styles);
  const r = await docxSoruNumaralariniKoru(input);
  assert.equal(r.buffer, input);
  assert.equal(r.numaraliParagraf, 0);
});

test("üst/alt simge anlamı Unicode ile korunur; temsil edilemeyen formül biçimi silinmez", async () => {
  const run = (align: string, t: string) => `<w:r><w:rPr><w:vertAlign w:val="${align}"/></w:rPr><w:t>${t}</w:t></w:r>`;
  const body = `<w:p><w:r><w:t>Ca</w:t></w:r>${run("superscript", "+2")}<w:r><w:t> H</w:t></w:r>${run("subscript", "2")}<w:r><w:t>O</w:t></w:r>${run("superscript", "XYZ")}</w:p>`;
  const r = await docxSoruNumaralariniKoru(numberedDocx(body));
  assert.equal(r.simgeDonusumu, 2);
  const doc = await texts(r.buffer);
  assert.deepEqual(doc.paragraphs, ["Ca⁺² H₂OXYZ"]);
  assert.equal((doc.xml.match(/<w:vertAlign/g) ?? []).length, 1);
});

test("Symbol μ Unicode olur; fontlara bölünmüş e üssünün eksi işareti ayrı dönüştürülmez", async () => {
  const run = (text: string, font = "", align = "superscript") => `<w:r><w:rPr>${font ? `<w:rFonts w:ascii="${font}" w:hAnsi="${font}"/>` : ""}<w:vertAlign w:val="${align}"/></w:rPr><w:t>${text}</w:t></w:r>`;
  const input = numberedDocx(`<w:p><w:r><w:t>e</w:t></w:r>${run("-")}${run("\uf06d", "Symbol")}${run("x")}</w:p>`
    + `<w:p>${run("\uf06d", "Calibri", "baseline")}${run("\uf071", "Symbol", "baseline")}</w:p>`);
  const before = new Uint8Array(input).slice();
  const r = await docxSoruNumaralariniKoru(input);
  const doc = await texts(r.buffer);
  assert.deepEqual(doc.paragraphs, ["e-μx", "\uf06d\uf071"]);
  assert.equal((doc.xml.match(/w:val="superscript"/g) ?? []).length, 3);
  assert.equal(r.simgeDonusumu, 1);
  assert.deepEqual(new Uint8Array(input), before);
});

test("numaralama dönüştürülürken resim baytları, tablo geometrisi ve diğer parçalar değişmez", async () => {
  const picture = new Uint8Array([137, 80, 78, 71, 9]);
  const body = '<w:tbl><w:tblPr/><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr>' + wordP("Kök?", wordNum(1)) + '</w:tc></w:tr></w:tbl>';
  const original = numberedDocx(body, basicNumbering, "", { "word/media/test.png": picture, "word/header.xml": '<unchanged />' });
  const r = await docxSoruNumaralariniKoru(original);
  const doc = await texts(r.buffer);
  assert.deepEqual(await doc.zip.file("word/media/test.png")!.async("uint8array"), picture);
  assert.equal(await doc.zip.file("word/header.xml")!.async("string"), '<unchanged />');
  assert.match(doc.xml, /w:gridSpan w:val="2"/);
});

for (const [name, extras, pattern] of [
  ["dış belge", { "_rels/.rels": '<Relationships><Relationship Type="test/officeDocument" TargetMode="External" Target="https://invalid.example/doc.xml"/></Relationships>' }, /dış kaynağa/],
  ["dizin dışına çıkan yol", { "_rels/.rels": '<Relationships><Relationship Type="test/officeDocument" Target="../../outside.xml"/></Relationships>' }, /yolu geçerli/],
  ["XML varlığı", { "word/document.xml": '<!DOCTYPE doc [<!ENTITY x "oops">]><doc>&x;</doc>' }, /XML tanımı/],
  ["bozuk XML", { "word/document.xml": '<doc><broken></doc>' }, /yapısı okunamadı/],
] as const) test(`${name} açık hata verir`, async () => {
  await assert.rejects(docxSoruNumaralariniKoru(numberedDocx(wordP("Örnek"), "", "", extras)), pattern);
});

test("desteklenmeyen liste biçimi numarayı tahmin ederek sürdürmez", async () => {
  await assert.rejects(docxSoruNumaralariniKoru(numberedDocx(wordP("Soru?", wordNum(1)), basicNumbering.replace('w:val="decimal"', 'w:val="chicago"'))), /liste biçimi henüz desteklenmiyor/);
});

test("bozuk ZIP ve sıkıştırılmış XML bombası açılmış boyut üzerinden reddedilir", async () => {
  await assert.rejects(docxSoruNumaralariniKoru(new Uint8Array([1, 2, 3]).buffer));
  await assert.rejects(docxSoruNumaralariniKoru(numberedDocx(wordP("Soru"), "", "", { "word/oversize.xml": "x".repeat(8 * 1024 * 1024 + 1) })), /açılmış içerik sınırını/);
});

test("resimlerin açılmış toplam baytı ve dosya sayısı da sınırlıdır", async () => {
  const media: Record<string, Uint8Array> = {};
  const chunk = new Uint8Array(17 * 1024 * 1024);
  for (let i = 0; i < 4; i++) media[`word/media/${i}.png`] = chunk;
  await assert.rejects(docxSoruNumaralariniKoru(numberedDocx(wordP("Soru"), "", "", media)), /açılmış içerik sınırını/);
  const files: Record<string, string> = {};
  for (let i = 0; i < 4097; i++) files[`extra/${i}.xml`] = "";
  await assert.rejects(docxSoruNumaralariniKoru(numberedDocx(wordP("Soru"), "", "", files)), /çok fazla dosya/);
});
