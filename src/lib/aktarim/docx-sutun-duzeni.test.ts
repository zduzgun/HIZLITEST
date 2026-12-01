import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { afterAll as after, test } from "vitest";
import JSZip from "jszip";
import { JSDOM } from "jsdom";
import { docxSoruNumaralariniKoru } from "./docx-soru-hazirlik";
import { soruAyristirHtml } from "./soru-parse-html";
import { aktarilabilirSoru, onizSoruYap } from "./soru-aktarim-onizleme";
import { basicNumbering, columnContinuationDocx, numberedDocx, syntheticChoices, WORD_NS, wordColumnBreak, wordNum, wordP, wordSection } from "./test-docx-fixture";

const dom = new JSDOM('');
globalThis.DOMParser = dom.window.DOMParser;
globalThis.XMLSerializer = dom.window.XMLSerializer;
after(() => dom.window.close());
const require = createRequire(import.meta.url);
const mammoth = require('mammoth');
require('mammoth/lib/unzip').openZip = require('mammoth/browser/unzip').openZip;

async function xml(buffer: ArrayBuffer): Promise<XMLDocument> {
  const archive = await JSZip.loadAsync(buffer);
  return new DOMParser().parseFromString(await archive.file('word/document.xml')!.async('string'), 'application/xml');
}
const paragraphs = (doc: XMLDocument) => Array.from(doc.getElementsByTagNameNS(WORD_NS, 'p'), p =>
  Array.from(p.getElementsByTagNameNS(WORD_NS, 't'), t => t.textContent).join('').trim()).filter(Boolean);
const atoms = (doc: XMLDocument) => Array.from(doc.getElementsByTagNameNS(WORD_NS, 't'), t => t.textContent?.trim() ?? '').filter(Boolean).sort();
async function parse(buffer: ArrayBuffer) {
  const prepared = await docxSoruNumaralariniKoru(buffer);
  const html = await mammoth.convertToHtml({ arrayBuffer: prepared.buffer });
  return { prepared, result: soruAyristirHtml(html.value, { wordNumaralariDogrulandi: true }) };
}

test('sürekli Word bölümleri sütun boyunca okunur; ayrı numara ve E devamı gerçek Mammoth yolunda birleşir', async () => {
  const input = columnContinuationDocx();
  const original = new Uint8Array(input).slice();
  const { prepared, result } = await parse(input);
  assert.deepEqual(result.sorular.map(q => q.no), [1,2,3,4]);
  assert.equal(result.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  assert.equal(result.sorular[2].secenekler[4], 'Bölünmüş şık devamı tamamlanır.');
  assert.equal(result.sorular[0].kok, 'I. İlk koşul\nII. İkinci koşul\nHangi birleşim uygundur?');
  assert.equal(result.sorular[1].kok, 'Sol alt kök?');
  const output = paragraphs(await xml(prepared.buffer));
  assert.ok(output.indexOf('2. Sol alt kök?') < output.indexOf('3. Sağ kök?'));
  assert.deepEqual(new Uint8Array(input), original);
  const originalAtoms = atoms(await xml(input));
  const afterAtoms = atoms(await xml(prepared.buffer));
  assert.deepEqual(afterAtoms.filter(t => !/^\d+\.\s*$/.test(t)), originalAtoms, 'Every original text run, including duplicates, must survive');
});

test('numara sütunu önceki sorunun B–E devamından sonra gelen yeni öncül grubuna bağlanır', async () => {
  const left = wordP('Önceki kök?', wordNum(1)) + wordP('A) Bölünmüş başlangıç', '<w:ind w:left="500"/>')
    + wordColumnBreak + wordP('Sağ kök?', wordNum(3)) + syntheticChoices();
  const body = wordP('tamamlanır.', '<w:ind w:left="200"/>')
    + ['B','C','D','E'].map(c => wordP(`${c}) Tam şık ${c}.`)).join('')
    + wordP('I- Yeni öncül') + wordP('II- Başka öncül') + wordP('Hangi sıra uygundur?') + syntheticChoices();
  const tail = wordP('', wordNum(1)) + wordColumnBreak + body + wordColumnBreak + wordP('Son sağ kök?', wordNum(3)) + syntheticChoices();
  const numbering = basicNumbering + '<w:num w:numId="3"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="3"/></w:lvlOverride></w:num>';
  const result = (await parse(numberedDocx(left + wordSection([5000,5000]) + tail + wordSection([300,4700,5000],true), numbering))).result;
  assert.equal(result.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  assert.equal(result.sorular[0].secenekler[0], 'Bölünmüş başlangıç tamamlanır.');
  assert.match(result.sorular[1].kok, /^I- Yeni öncül\nII- Başka öncül/);
  assert.equal(result.sorular[1].secenekler.length, 5);
});

for (const [name, replace] of [
  ['açık sütun geçişi eksik', (s: string) => s.replace(wordColumnBreak,'')],
  ['sütun kenarı uyuşmuyor', (s: string) => s.replace('w:w="4700"','w:w="4500"').replace('w:w="5000"','w:w="5200"')],
  ['sürekli bölüm değil', (s: string) => s.replace('<w:type w:val="continuous"/>','')],
  ['yeni sayfa talimatı var', (s: string) => s.replace('<w:ind w:left="500"/>','<w:pageBreakBefore/><w:ind w:left="500"/>')],
  ['arada işlenmiş sayfa sonu var', (s: string) => s.replace(wordP('I. İlk koşul'), wordP('I. İlk koşul').replace('<w:r>', '<w:r><w:lastRenderedPageBreak/>'))],
  ['sağdan sola bölüm', (s: string) => s.replace('<w:type w:val="continuous"/>','<w:type w:val="continuous"/><w:bidi/>')],
  ['numara sütununda nesne', (s: string) => s.replace(wordP('',wordNum(1)), wordP('',wordNum(1)).replace('</w:p>','<w:r><w:object/></w:r></w:p>'))],
] as const) test(`belirsiz geometri içerik sırasını tahmin etmez: ${name}`, async () => {
  const archive = await JSZip.loadAsync(columnContinuationDocx());
  const source = await archive.file('word/document.xml')!.async('string');
  const changed = replace(source);
  assert.notEqual(changed, source);
  archive.file('word/document.xml',changed);
  const r = await docxSoruNumaralariniKoru(await archive.generateAsync({type:'arraybuffer'}));
  const order = paragraphs(await xml(r.buffer));
  assert.ok(order.indexOf('3. Sağ kök?') < order.indexOf('2. Sol alt kök?'));
  assert.ok(order.includes('devamı tamamlanır.'));
});

test('zaten numarası olan kökün Roma öncülleri ayrı numara için çalınmaz', async () => {
  const numbered = wordP('Numaralı kök?', wordNum(1)) + wordP('I. Ön koşul') + wordP('II. Son koşul') + wordP('Hangisi uygundur?') + syntheticChoices();
  const source = wordP('',wordNum(1)) + wordColumnBreak + numbered + wordColumnBreak + wordP('Sağ kök?',wordNum(1)) + syntheticChoices();
  const input = numberedDocx(source + wordSection([300,4700,5000]) + wordP('Alt kök?',wordNum(1)) + syntheticChoices() + wordColumnBreak + wordP('Sağ alt?',wordNum(1)) + syntheticChoices() + wordSection([5000,5000],true),basicNumbering);
  const r = await docxSoruNumaralariniKoru(input);
  assert.ok(paragraphs(await xml(r.buffer)).indexOf('3. Sağ kök?') < paragraphs(await xml(r.buffer)).indexOf('4. Alt kök?'));
});

test('ayrı numara için birden fazla eksiksiz öncül grubu varsa eşleştirme yapılmaz', async () => {
  const archive = await JSZip.loadAsync(columnContinuationDocx());
  const original = await archive.file('word/document.xml')!.async('string');
  const duplicate = wordP('I. Başka koşul')+wordP('II. Son koşul')+wordP('Hangi sonuç?')+syntheticChoices();
  archive.file('word/document.xml', original.replace(wordP('Hangi birleşim uygundur?')+syntheticChoices(),wordP('Hangi birleşim uygundur?')+syntheticChoices()+duplicate));
  const result = await docxSoruNumaralariniKoru(await archive.generateAsync({type:'arraybuffer'}));
  const p = paragraphs(await xml(result.buffer));
  assert.ok(p.indexOf('3. Sağ kök?') < p.indexOf('2. Sol alt kök?'));
});

test('devam satırı yanlış hizalı, soru veya tamamlanmış cümle ise son şıkla birleştirilmez', async () => {
  for (const [oldValue,newValue] of [['devamı tamamlanır.','yeni soru?'],['Bölünmüş şık','Bölünmüş şık.']] as const) {
    const archive = await JSZip.loadAsync(columnContinuationDocx());
    archive.file('word/document.xml',(await archive.file('word/document.xml')!.async('string')).replace(oldValue,newValue));
    const result = (await parse(await archive.generateAsync({type:'arraybuffer'}))).result;
    assert.equal(aktarilabilirSoru(onizSoruYap(result.sorular.find(q => q.no===3)!)),false);
  }
  const archive = await JSZip.loadAsync(columnContinuationDocx());
  const source = await archive.file('word/document.xml')!.async('string');
  archive.file('word/document.xml', source.replace(wordP('devamı tamamlanır.', '<w:ind w:left="500"/>'),wordP('devamı tamamlanır.', '<w:ind w:left="600"/>')));
  const result = (await parse(await archive.generateAsync({type:'arraybuffer'}))).result;
  assert.equal(aktarilabilirSoru(onizSoruYap(result.sorular.find(q => q.no===3)!)),false);
});

test('soru numaraları ve içerik değişse de aynı geometri eşleştirilir', async () => {
  const archive = await JSZip.loadAsync(columnContinuationDocx());
  const numbers = await archive.file('word/numbering.xml')!.async('string');
  archive.file('word/numbering.xml', numbers.replace('<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>',
    '<w:num w:numId="1"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="11"/></w:lvlOverride></w:num>').replace('w:val="3"/></w:lvlOverride>', 'w:val="13"/></w:lvlOverride>'));
  const result = (await parse(await archive.generateAsync({type:'arraybuffer'}))).result;
  assert.deepEqual(result.sorular.map(q => q.no), [11,12,13,14]);
  assert.equal(result.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))),true);
});
