import assert from "node:assert/strict";
import { afterAll as after, test } from "vitest";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { soruAyristirHtml } from "./soru-parse-html";
import { aktarilabilirSoru, onizSoruYap } from "./soru-aktarim-onizleme";

const dom = new JSDOM("");
globalThis.DOMParser = dom.window.DOMParser;
after(() => dom.window.close());
const letters = ["A", "B", "C", "D", "E"];
const image = 'data:image/png;base64,aGVsbG8=';
const choices = (n = 5) => Array.from({ length: n }, (_, i) => `<p>${String.fromCharCode(65 + i)}) Seçenek ${i + 1}</p>`).join("");
const question = (no = 1) => `<p>${no}. Hangi örnek uygundur?</p>${choices()}`;
const dataTable = '<table><tr><th>Ölçüm</th><th>Değer</th></tr><tr><td>Test</td><td>12</td></tr></table>';
const blocked = (q: ReturnType<typeof soruAyristirHtml>["sorular"][number]) => assert.ok(q.aktarimEngelleri?.length);

const metadataTable = '<table><tr><td>Disiplin/Bölüm</td><td>Soru Numaraları</td></tr><tr><td>Örnek ders</td><td>1–2</td></tr></table>';
const cover = (count = 2) => '<p>ÖRNEK FAKÜLTESİ SINAVI</p><p>Not:</p>'
  + `<p>1. Bu sınav toplam ${count} sorudan oluşmaktadır.</p><p>2. Kimliğinizi masaya koyunuz.</p>`
  + '<p>SINAVLARDA UYULACAK KURALLAR</p><p>1. Salon kurallarına uyunuz.</p>' + metadataTable;
const reference = `<p>Standard Normal Probabilities</p><p><img src="${image}"></p>`;

test("numaralı kapak kuralları ve dağılım tablosu soruların dışında, incelenebilir ayrı bölümde kalır", () => {
  const r = soruAyristirHtml(cover() + question(1) + question(2));
  assert.deepEqual(r.sorular.map(q => q.no), [1, 2]);
  assert.equal(r.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  assert.equal(r.ayriBolumler?.length, 1);
  assert.equal(r.ayriBolumler[0].tur, "kapak");
  assert.match(r.ayriBolumler[0].html, /Kimliğinizi masaya koyunuz/);
  assert.match(r.ayriBolumler[0].html, /Soru Numaraları/);
  assert.equal(r.sorular.some(q => /Kimliğinizi|Disiplin/.test(q.kokHtml ?? q.kok)), false);
});

test("kapak tablosundan sonraki eksik numaralı kök sessizce atılmaz", () => {
  const r = soruAyristirHtml(cover() + '<p>1. Aşağıdaki koşulları değerlendiriniz.</p>' + question(2));
  assert.equal(r.ayriBolumler?.length, 0);
  assert.ok(r.sorular.some(q => q.no === 1 && q.kok.includes("koşulları değerlendiriniz")));
  assert.equal(r.sorular.every(q => !aktarilabilirSoru(onizSoruYap(q))), true);
});

for (const prefix of [
  '<p>1. Hangisi uygundur?</p>',
  `<p><img src="file:///missing.png"></p>`,
  '<p><w:object></w:object></p>',
]) test(`kapaktaki gerçek soru veya kayıp içerik sınır temizliğiyle gizlenmez: ${prefix.slice(0, 35)}`, () => {
  const r = soruAyristirHtml(cover().replace(metadataTable, prefix + metadataTable) + question(1) + question(2));
  assert.equal(r.ayriBolumler?.length, 0);
  assert.equal(r.sorular.every(q => !aktarilabilirSoru(onizSoruYap(q))), true);
});

test("sondaki başvuru tabloları köke girmez; tüm resimleri ayrı bölümde korunur", () => {
  const r = soruAyristirHtml(cover() + question(1) + question(2) + `<p><img src="${image}"></p>` + reference);
  assert.equal(r.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  assert.deepEqual(r.ayriBolumler?.map(b => b.tur), ["kapak", "ek"]);
  assert.equal(new DOMParser().parseFromString(r.ayriBolumler![1].html, "text/html").images.length, 2);
  assert.equal(r.sorular[1].gorseller.length, 0);
  assert.equal(r.sorular[1].kok, "Hangi örnek uygundur?");
});

test("başlıklı son ek soru sayısı beyanı olmadan da ayrılır; kök içi başlık ayrılmaz", () => {
  const r = soruAyristirHtml(question() + reference);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
  assert.equal(r.ayriBolumler?.[0].tur, "ek");
  const inStem = soruAyristirHtml(`<p>1. Tabloyu kullanınız.</p>${reference}${choices()}`);
  assert.equal(inStem.ayriBolumler?.length, 0);
  assert.equal(inStem.sorular[0].gorseller.length, 1);
  assert.match(inStem.sorular[0].kok, /Standard Normal Probabilities/);
});

for (const tail of [
  `<p><img src="${image}"></p>`,
  reference + '<p>Ölçüm hakkında bilinmeyen açıklama.</p>',
  reference + '<p><img src="file:///missing.png"></p>',
  reference + '<p><sup>2</sup></p>',
  reference + question(3),
]) test("bilinmeyen dipnot, sonraki soru veya kayıp içerik başvuru bölümü diye gizlenmez", () => {
  const r = soruAyristirHtml(cover() + question(1) + question(2) + tail);
  assert.equal(r.ayriBolumler?.some(b => b.tur === "ek"), false);
  blocked(r.sorular[1]);
});

test("sayım tutmazsa başlıktan önceki sahipsiz resim ek sayılmaz", () => {
  for (const html of [cover(3) + question(1) + question(2), cover(2) + question(2)]) {
    const r = soruAyristirHtml(html + `<p><img src="${image}"></p>` + reference);
    blocked(r.sorular.at(-1)!);
  }
});

test("ve ile verilen ortak açıklama ve veri tablosu yalnız kendi soru çiftine eklenir", () => {
  const r = soruAyristirHtml(question(6) + '<p>7 ve 8 nolu soruları aşağıdaki bilgiye göre cevaplandırınız.</p>'
    + '<p>İki grubun ölçümleri verilmiştir.</p>' + dataTable + question(7) + question(8) + question(9));
  assert.deepEqual(r.sorular.map(q => q.no), [6, 7, 8, 9]);
  for (const q of r.sorular.slice(1, 3)) {
    assert.match(q.kok, /İki grubun ölçümleri/);
    assert.match(q.kokHtml!, /<table>/);
  }
  for (const q of [r.sorular[0], r.sorular[3]]) assert.doesNotMatch(q.kokHtml ?? q.kok, /İki grubun ölçümleri|<table>/);
  assert.equal(r.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
});

test("tek paragraftaki ardışık sayısal öncüller yeni soru yaratmaz", () => {
  const r = soruAyristirHtml('<p>12. Doğru sıralamayı seçiniz.</p><p>1- İlk koşul 2-İkinci koşul 3- Son koşul</p>' + choices());
  assert.deepEqual(r.sorular.map(q => q.no), [12]);
  assert.match(r.sorular[0].kok, /1- İlk koşul 2-İkinci koşul 3- Son koşul/);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
});

test("boşluksuz küçük harfli şık etiketi D ile E'yi birleştirmez", () => {
  const r = soruAyristirHtml('<p>4. Hangisi uygundur?</p><p>a.Bir</p><p>b.İki</p><p>c.Üç</p><p>d. Dört e.Beş</p>');
  assert.deepEqual(r.sorular[0].secenekler, ["Bir", "İki", "Üç", "Dört", "Beş"]);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
});

test("şık içindeki D- kimyasal adlandırması fazladan D seçeneği üretmez", () => {
  const q = soruAyristirHtml(question().replace("Seçenek 3", "D-örnek ölçümü")).sorular[0];
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  assert.equal(q.secenekler[2], "D-örnek ölçümü");
});

for (const label of ["(1)", "( 1 )", "1)", "1-", "Soru 1:"]) test(`farklı Word soru etiketleri kök metninden ayrılır: ${label}`, () => {
  const q = soruAyristirHtml(`<p><strong>${label} Hangi örnek uygundur?</strong></p>${choices()}`).sorular[0];
  assert.equal(q.no, 1);
  assert.equal(q.kok, "Hangi örnek uygundur?");
  assert.match(q.kokHtml!, /<strong>Hangi örnek uygundur\?<\/strong>/);
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
});

test("ayrı soru numarası ve şıkları yatay hücrelerdeki Word yerleşimi eksiksiz ayrılır", () => {
  const html = '<p>5.</p><table><tr><td>I. Birinci öncül</td><td>II. İkinci öncül</td></tr>'
    + '<tr><td>Verilen öncüllerden</td><td>hangisi uygundur?</td></tr>'
    + '<tr><td>A) Bir</td><td>B) İki</td></tr><tr><td>C) Üç</td><td>D) Dört</td></tr></table><p>E) Beş</p>';
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 1);
  const q = r.sorular[0];
  assert.equal(q.no, 5);
  assert.match(q.kok, /I\. Birinci öncül\nII\. İkinci öncül\nVerilen öncüllerden\nhangisi uygundur\?/);
  assert.deepEqual(q.secenekler, ["Bir", "İki", "Üç", "Dört", "Beş"]);
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
});

const matrix = '<table><tr><th>Seçenek</th><th>Ölçüm I</th><th>Ölçüm II</th></tr>'
  + letters.map((l, i) => `<tr><td>${l})</td><td>Değer ${i + 1}</td><td>Sonuç ${i + 1}</td></tr>`).join("") + '</table>';
test("A–E matrisinin tüm hücreleri ve başlıkları özgün tabloda ve şıklarda korunur", () => {
  const q = soruAyristirHtml(`<h2>13. Uygun ölçüm bileşimini seçiniz.</h2>${matrix}`).sorular[0];
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  assert.deepEqual(q.secenekler, letters.map((_, i) => `Değer ${i + 1} · Sonuç ${i + 1}`));
  const doc = new DOMParser().parseFromString(q.kokHtml!, "text/html");
  assert.equal(doc.querySelectorAll("tr").length, 6);
  assert.equal(doc.querySelectorAll("th").length, 3);
  assert.equal(q.kok, "Uygun ölçüm bileşimini seçiniz.");
});

test("matris benzeri veri tablosundan sonra gerçek şıklar varsa tablo kökte kalır", () => {
  const q = soruAyristirHtml(`<p>1. Hangisi uygundur?</p>${matrix}${choices()}`).sorular[0];
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  assert.deepEqual(q.secenekler, letters.map((_, i) => `Seçenek ${i + 1}`));
  assert.match(q.kokHtml!, /Ölçüm II/);
});

test("matris hücresindeki çoklu paragraf ve satır sonları şıkta bitişmez", () => {
  const html = matrix.replace('Değer 1', '<p>İlk satır</p><p>İkinci satır<br>Üçüncü satır</p>');
  const q = soruAyristirHtml(`<p>1. Hangi birleşim uygundur?</p>${html}`).sorular[0];
  assert.equal(q.secenekler[0], "İlk satır İkinci satır Üçüncü satır · Sonuç 1");
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
});

for (const invalid of [matrix.replace('B)', 'C)'), matrix.replace('<td>Değer 1', '<td colspan="2">Değer 1'), matrix.replace('Değer 1', `<img src="${image}">`)]) {
  test("belirsiz/zengin A–E tablosu metin şıkkına indirgenmez", () => {
    const q = soruAyristirHtml(`<p>1. Hangi birleşim uygundur?</p>${invalid}`).sorular[0];
    assert.equal(aktarilabilirSoru(onizSoruYap(q)), false);
    assert.match(q.kokHtml!, /<table>/);
  });
}

test("ortak açıklama aralığı yeni soru oluşturmaz; yalnız ilgili köklere eksiksiz eklenir", () => {
  const r = soruAyristirHtml(`${question(41)}<p>Soru 42-43 için ortak açıklama.</p><p>İkinci açıklama satırı.</p>${question(42)}${question(43)}${question(44)}`);
  assert.deepEqual(r.sorular.map(q => q.no), [41, 42, 43, 44]);
  assert.equal(r.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  for (const q of r.sorular.slice(1, 3)) assert.match(q.kok, /Soru 42-43 için ortak açıklama\.\nİkinci açıklama satırı\./);
  assert.doesNotMatch(r.sorular[3].kok, /ortak açıklama/);
});

test("ortak açıklamanın kayıp görseli tüm ilgili soruları engeller", () => {
  const r = soruAyristirHtml(`<p>Soru 2–3 için ortak açıklama.</p><p><img src="file:///missing.png"></p>${question(2)}${question(3)}`);
  assert.equal(r.sorular.length, 2);
  assert.equal(r.sorular.every(q => !aktarilabilirSoru(onizSoruYap(q))), true);
});

test("beş şık sonrası bölüm H1 başlığı ayrılır; içerikli başlık atılmaz", () => {
  const r = soruAyristirHtml(`${question(1)}<h1>BÖLÜM BAŞLIĞI</h1>${question(2)}`);
  assert.equal(r.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  assert.equal(r.ozet?.atlananBlokSayisi, 1);
  const q = soruAyristirHtml(`${question(1)}<h1>EK BİLGİ<sup>2</sup></h1>${question(2)}`).sorular[0];
  blocked(q);
});

test("doğrulanan Word numaraları farklı sütun sırasında sıralanır; yapıştırma kuralları değişmez", () => {
  const html = question(16) + question(13);
  assert.equal(aktarilabilirSoru(onizSoruYap(soruAyristirHtml(html).sorular[1])), false);
  const word = soruAyristirHtml(html, { wordNumaralariDogrulandi: true });
  assert.deepEqual(word.sorular.map(q => q.no), [13, 16]);
  assert.equal(word.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  assert.match(word.sorular[0].bicimNotlari!.join(" "), /Word sütun sırası/);
});

test("Word sütunları arasında kalan cümle parçası olası tüm sahipleri engeller; radyo açamaz", () => {
  const r = soruAyristirHtml(question(16) + question(13) + '<p>Hangi şıkka ait olduğu belirsiz devam.</p>', { wordNumaralariDogrulandi: true });
  assert.equal(r.sorular.every(q => !aktarilabilirSoru(onizSoruYap(q))), true);
  assert.equal(r.sorular.every(q => q.aktarimEngelleri?.some(x => /Word sütunları arasında/.test(x))), true);
  const duplicate = soruAyristirHtml(question(1) + question(1), { wordNumaralariDogrulandi: true });
  assert.equal(duplicate.sorular.every(q => !aktarilabilirSoru(onizSoruYap(q))), true);
});

test("otomatik numaralı kapak talimatları gerçek sorularla aynı numara olsa da aday değildir", () => {
  const instructions = '<p>1. Soru kitapçığındaki soruların dağılımı aşağıdadır:</p>'
    + '<p>2. Bu sınav için verilen cevaplama süresi 120 dakikadır.</p>';
  const r = soruAyristirHtml(instructions + question(1) + question(2));
  assert.deepEqual(r.sorular.map(q => q.no), [1, 2]);
  assert.equal(r.sorular.every(q => aktarilabilirSoru(onizSoruYap(q))), true);
  const actual = soruAyristirHtml('<p>1. Bu sınav için verilen cevaplama süresi 120 dakikadır.</p>' + choices()).sorular[0];
  assert.equal(aktarilabilirSoru(onizSoruYap(actual)), true);
});

test("Word o:p işaretleri ve boş biçimli paragraflar geçerli soruyu engellemez", () => {
  const html = `<p class="MsoNormal">1. Hangi örnek uygundur?<o:p>&nbsp;</o:p></p>`
    + letters.map((c, i) => `<p>${c}) Seçenek ${i + 1}<o:p></o:p></p>`).join("")
    + '<p><o:p>&nbsp;</o:p></p><p><span>&nbsp;</span></p><p><strong> </strong></p>';
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].kok, "Hangi örnek uygundur?");
  assert.deepEqual(r.sorular[0].secenekler, letters.map((_, i) => `Seçenek ${i + 1}`));
  assert.deepEqual(r.sorular[0].aktarimEngelleri, []);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
});

test("yalnız boşluk içeren paragraflar son şıktan sonra belirsiz metin sayılmaz", () => {
  const r = soruAyristirHtml(`${question()}<p>&nbsp;</p><p><span> \t </span></p><p><em>&nbsp;</em></p>`);
  assert.deepEqual(r.sorular[0].aktarimEngelleri, []);
  assert.equal(r.sorular[0].secenekler[4], "Seçenek 5");
});

test("o:p içindeki gerçek metin korunur, etiket ve olay öznitelikleri taşınmaz", () => {
  const q = soruAyristirHtml(`<p>1. <o:p onclick="bad()"><strong>Örnek &lt; 5</strong></o:p> uygun mu?</p>${choices()}`).sorular[0];
  assert.equal(q.kok, "Örnek < 5 uygun mu?");
  assert.match(q.kokHtml ?? "", /<strong>Örnek &lt; 5<\/strong>/);
  assert.doesNotMatch(q.kokHtml ?? "", /o:p|onclick|bad\(\)/);
  assert.deepEqual(q.aktarimEngelleri, []);
});

for (const content of ['<w:object></w:object>', '<math>2</math>', '<img src="file:///missing.png">']) {
  test(`Word o:p sarmalayıcısı gerçek içerik kaybını gizlemez: ${content}`, () => {
    const q = soruAyristirHtml(`<p>1. Hangi örnek uygundur?<o:p>${content}</o:p></p>${choices()}`).sorular[0];
    blocked(q);
    assert.equal(aktarilabilirSoru(onizSoruYap(q)), false);
  });
}

test("belge etiketleri dinamik düzenli ifade üretmeden doğrulanır", () => {
  const source = readFileSync(`${process.cwd()}/src/lib/aktarim/soru-belge-yapisi.ts`, "utf8");
  assert.doesNotMatch(source, /new\s+RegExp\s*\(/);
});

for (const suffix of ["", ")", ".", ":", "-"]) {
  test(`çıplak A ve ${JSON.stringify(suffix)} son ekli B–E hücrelerinin davranışı korunur`, () => {
    const rows = letters.map((c, i) => `<tr><td>${c}${i ? suffix : ""}</td><td>Seçenek ${i + 1}</td></tr>`).join("");
    const result = soruAyristirHtml(`<table><tr><td>86.</td><td>Which value applies?</td></tr>${rows}</table>`);
    assert.equal(result.sorular.length, 1);
    assert.equal(result.sorular[0].no, 86);
    assert.deepEqual(result.sorular[0].secenekler, letters.map((_, i) => `Seçenek ${i + 1}`));
    assert.equal(aktarilabilirSoru(onizSoruYap(result.sorular[0])), true);
  });
}

test("başlık biçimli numarasız koşul etkin kökte ve aktarılabilir içerikte korunur", () => {
  const r = soruAyristirHtml(`<p>1. Which condition applies?</p><h2>The specimen was heated before measurement.</h2>${choices()}`);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].kok, "Which condition applies?\nThe specimen was heated before measurement.");
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
  assert.equal(r.ozet?.atlananBlokSayisi, 0);
});
test("cümle köklü düz sayısal alt maddelerin belirsiz sahipleri hazır olmaz", () => {
  const r = soruAyristirHtml(`<p>1. Evaluate both conditions below.</p><p>1. First condition</p><p>2. Second condition</p><p>Which combination applies?</p>${choices()}`);
  assert.ok(r.sorular.length > 0);
  assert.equal(r.sorular.some(q => aktarilabilirSoru(onizSoruYap(q))), false);
  r.sorular.forEach(blocked);
  const stems = r.sorular.map(q => q.kok).join("\n");
  for (const text of ["Evaluate both conditions below.", "First condition", "Second condition", "Which combination applies?"]) assert.ok(stems.includes(text));
  assert.equal(r.ozet?.atlananBlokSayisi, 0);
});
test("sayısal iki veri satırı soru işaretiyle yerleşim sayılmaz; tablo Q5'te kalır", () => {
  const table = '<table><tr><td>1.</td><td>Measurement A?</td></tr><tr><td>2.</td><td>Measurement B</td></tr></table>';
  const r = soruAyristirHtml(`<p>5. Which measurement is valid?</p>${table}${choices()}`);
  assert.deepEqual(r.sorular.map(q => q.no), [5]);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
  assert.equal(r.ozet?.veriTablosuSayisi, 1);
  const doc = new dom.window.DOMParser().parseFromString(r.sorular[0].kokHtml!, "text/html");
  assert.deepEqual(Array.from(doc.querySelector("table")!.rows, row => Array.from(row.cells, cell => cell.textContent)), [["1.", "Measurement A?"], ["2.", "Measurement B"]]);
});
test("aynı veri satırındaki çıplak A–E değerleri seçenek satırı kanıtı olmaz", () => {
  const table = '<table><tr><td>1.</td><td>Measurement?</td></tr><tr><td>A</td><td>B</td><td>C</td><td>D</td><td>E</td></tr></table>';
  const r = soruAyristirHtml(`<p>5. Which measurement is valid?</p>${table}${choices()}`);
  assert.deepEqual(r.sorular.map(q => q.no), [5]);
  assert.equal(r.ozet?.veriTablosuSayisi, 1);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
});
test("belirsiz sayısal zincir sonraki tam soruyu birleştirmez ve açık anahtarını değiştirmez", () => {
  const r = soruAyristirHtml(`<p>1. Evaluate both conditions below.</p><p>1. First condition</p><p>2. Second condition</p><p>Which combination applies?</p>${choices()}${question(3)}<p>Cevap Anahtarı</p><p>1 D</p><p>2 B</p><p>3 E</p>`);
  r.sorular.slice(0, -1).forEach(q => assert.equal(aktarilabilirSoru(onizSoruYap(q)), false));
  const q = r.sorular.at(-1)!;
  assert.equal(q.no, 3);
  assert.equal(q.kok, "Hangi örnek uygundur?");
  assert.equal(q.dogruIndex, 4);
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
});
test("ardışık cümle sorularının kaynak numaraları ve açık anahtarları korunur", () => {
  const r = soruAyristirHtml(`<p>7. Uygun ilk örneği seçiniz.</p>${choices()}<p>8. Uygun ikinci örneği seçiniz.</p>${choices()}<p>Cevap Anahtarı</p><p>7 C</p><p>8 D</p>`);
  assert.deepEqual(r.sorular.map(q => [q.no, q.dogruIndex]), [[7, 2], [8, 3]]);
  r.sorular.forEach(q => assert.equal(aktarilabilirSoru(onizSoruYap(q)), true));
});

test("numaralı yönergeler ilk gerçek soru 1'i yutmaz", () => {
  const r = soruAyristirHtml(`<p>GENEL AÇIKLAMA</p><p>1. Adınızı yazın.</p><p>2. Süreyi kontrol edin.</p>${question()}`);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].no, 1);
  assert.equal(r.sorular[0].kok, "Hangi örnek uygundur?");
  assert.equal(r.sorular[0].secenekler.length, 5);
  assert.ok((r.ozet?.atlananBlokSayisi ?? 0) > 0);
});
test("hücrede çıplak A ve iç veri tablosu beş şıktan ayrılır", () => {
  const rows = letters.map((c, i) => `<tr><td></td><td>${i === 0 ? "A" : c + ")"}</td><td>Seçenek ${i + 1}</td></tr>`).join("");
  const r = soruAyristirHtml(`<table><tr><td>86.</td><td><p>Tablo için hangi ifade uygundur?</p>${dataTable}</td></tr>${rows}</table>`);
  assert.equal(r.sorular.length, 1);
  const q = r.sorular[0];
  assert.equal(q.no, 86);
  assert.deepEqual(q.secenekler, letters.map((_, i) => `Seçenek ${i + 1}`));
  assert.match(q.kokHtml ?? "", /<table/);
  assert.equal(q.kokHtml?.includes("Seçenek"), false);
  assert.equal(q.dogruIndex, null);
  assert.ok(q.bicimNotlari?.length);
});
test("numaralı kapak OL soru veya seçenek olmaz", () => {
  const r = soruAyristirHtml(`<ol><li>Adınızı yazın.</li><li>Süreyi kontrol edin.</li></ol>${question()}`);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].no, 1);
  assert.ok((r.ozet?.atlananBlokSayisi ?? 0) >= 2);
});
test("otomatik küçük harf listesi seçenek olur", () => {
  const q = soruAyristirHtml(`<p>1. Uygun örneği seçiniz.</p><ol type="a">${letters.map((c) => `<li>Örnek ${c}</li>`).join("")}</ol>`).sorular[0];
  assert.deepEqual(q.secenekler, letters.map((c) => `Örnek ${c}`));
});
test("Roma listesi ve düz alt maddeler kökte kalır", () => {
  const q = soruAyristirHtml(`<p>1. Hangi küme uygundur?</p><ol type="I"><li>İlk ifade</li><li>İkinci ifade</li></ol><p>III. Son ifade</p>${choices()}`).sorular[0];
  assert.match(q.kok, /I\. İlk ifade\nII\. İkinci ifade\nIII\. Son ifade/);
  assert.equal(q.secenekler.length, 5);
});
test("tek satırlı kapsayıcı ve paragraf/BR sınırları korunur", () => {
  const q = soruAyristirHtml(`<table><tr><td>9.</td><td><p><strong>İlk satır</strong><br>İkinci satır?</p><p>III. Alt ifade</p>${choices()}</td></tr></table>`).sorular[0];
  assert.equal(q.no, 9);
  assert.match(q.kok, /İlk satır\nİkinci satır\?\nIII\. Alt ifade/);
  assert.match(q.kokHtml ?? "", /<strong>İlk satır<\/strong>/);
  assert.equal(q.secenekler.length, 5);
});
test("aynı ve geriye dönen gerçek numaralar görünür ve engelli", () => {
  const r = soruAyristirHtml(question(2) + question(2) + question(1) + '<p>Cevap Anahtarı</p><p>2 C</p>');
  assert.deepEqual(r.sorular.map((q) => q.no), [2, 2, 1]);
  r.sorular.forEach(blocked);
  assert.equal(r.sorular[0].dogruIndex, null);
  assert.equal(r.sorular[1].dogruIndex, null);
});
// HIZLITEST: 4 şık geçerlidir (MediCalender yalnız 5 kabul eder); 4 şıklı soru atılmaz ve engellenmez.
for (const n of [0, 3, 6]) test(`${n} seçenekli tanınabilir soru atılmaz ve engellenir`, () => {
  const q = soruAyristirHtml(`<p>1. Hangi örnek uygundur?</p>${choices(n)}`).sorular[0];
  assert.ok(q);
  assert.equal(q.secenekler.length, n);
  blocked(q);
});
test("4 seçenekli tanınabilir soru atılmaz ve aktarılabilir", () => {
  const q = soruAyristirHtml(`<p>1. Hangi örnek uygundur?</p>${choices(4)}`).sorular[0];
  assert.ok(q);
  assert.equal(q.secenekler.length, 4);
  assert.deepEqual(q.aktarimEngelleri, []);
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
});
test("boş kök ve belirsiz yeni aday görünür", () => {
  const r = soruAyristirHtml(`<p>1.</p>${choices()}<p>2. Belirsiz ifade</p>`);
  assert.equal(r.sorular.length, 2);
  r.sorular.forEach(blocked);
});
test("veri tablosu hücresinde biçim, birleşim ve görsel bir kez korunur", () => {
  const q = soruAyristirHtml(`<p>1. Hangi değer uygundur?</p><table><tr><td colspan="2" rowspan="3"><p><u>Örnek</u><br>Devam</p><img src="${image}" alt='a&quot;&lt;b'></td></tr></table>${choices()}`).sorular[0];
  assert.deepEqual(q.gorseller, [image]);
  assert.equal((q.kokHtml?.match(/<img/g) ?? []).length, 1);
  assert.match(q.kokHtml ?? "", /colspan="2" rowspan="3"/);
  assert.match(q.kokHtml ?? "", /<u>Örnek<\/u><br/);
  assert.match(q.kokHtml ?? "", /alt="a&quot;&lt;b"/);
});
test("güvensiz hücre birleşimleri pozitif güvenli değere düşer", () => {
  const q = soruAyristirHtml(`<p>1. Hangi tablo uygundur?</p><table><tr><td colspan="0" rowspan="1000">X</td><td colspan="-1" rowspan="abc">Y</td></tr></table>${choices()}`).sorular[0];
  assert.equal((q.kokHtml?.match(/(?:colspan|rowspan)="1"/g) ?? []).length, 4);
});
test("kök öncesi sahipsiz tablo görünür engel oluşturur", () => {
  const q = soruAyristirHtml(`${dataTable}${question()}`).sorular[0];
  blocked(q);
  assert.match(q.kokHtml ?? "", /<table/);
});
test("seçenek resmi/tablosu köke taşınmaz ve engellenir", () => {
  for (const rich of [`<img src="${image}">`, dataTable]) {
    const q = soruAyristirHtml(`<p>1. Hangi örnek uygundur?</p><p>A) İlk ${rich}</p>${choices().replace('<p>A) Seçenek 1</p>', '')}`).sorular[0];
    blocked(q);
    assert.equal(q.gorseller.length, 0);
    assert.equal(q.kokHtml?.includes('<table') ?? false, false);
  }
});
test("yerel, uzak, eksik ve desteklenmeyen resim kaynağı engellenir", () => {
  for (const src of ['file:///private/image.png', 'https://example.com/image.png', '', 'data:image/svg+xml;base64,PHN2Zz4=']) {
    const q = soruAyristirHtml(`<p>1. Hangi şekil uygundur?<img src="${src}"></p>${choices()}`).sorular[0];
    blocked(q);
    assert.equal(q.gorseller.length, 0);
    assert.equal((q.kokHtml?.includes(src) ?? false) && !!src, false);
  }
});
test("ham öznitelikler ve script kaldırılır, metin/alt kaçırılır", () => {
  const q = soruAyristirHtml(`<p onclick="bad()">1. <strong style="color:red">&lt;örnek&gt;</strong> uygun mu?<script>danger()</script><img src="${image}" onerror="bad()" alt='&quot;&lt;x&gt;'></p>${choices()}`).sorular[0];
  assert.doesNotMatch(q.kokHtml ?? '', /onclick|onerror|style=|script|danger/);
  assert.match(q.kokHtml ?? '', /&lt;örnek&gt;/);
});
test("sup/sub HTML biçimi ve düz metindeki kapsamı korunur", () => {
  const q = soruAyristirHtml(`<p>1. X<sup>2</sup> ve Y<sub>3</sub> uygun mu?</p>${choices()}`).sorular[0];
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  assert.equal(q.kok, "X^(2) ve Y_(3) uygun mu?");
  assert.match(q.kokHtml!, /X<sup>2<\/sup> ve Y<sub>3<\/sub>/);
});

for (const dirty of ['<sup><object></object></sup>', '<sup><img src="file:///lost.png"></sup>',
  `<sup><img src="${image}"></sup>`, '<sup><sub>2</sub></sup>']) {
  test("simge desteği kayıp nesne, medya veya iç içe kapsamı gizlemez", () => {
    blocked(soruAyristirHtml(`<p>1. x${dirty} uygun mu?</p>${choices()}`).sorular[0]);
  });
}

test("üst simgedeki şık metni kayıt için açık üs gösterimine çevrilir", () => {
  const q = soruAyristirHtml(question().replace("Seçenek 1", "e<sup>-μx</sup>")).sorular[0];
  assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  assert.equal(q.secenekler[0], "e^(-μx)");
});
test("aynı satırdaki A–E seçenekleri kökten ayrılır", () => {
  const q = soruAyristirHtml('<p>1. Hangi örnek uygundur? A) Bir B) İki C) Üç D) Dört E) Beş</p>').sorular[0];
  assert.equal(q.kok, 'Hangi örnek uygundur?');
  assert.deepEqual(q.secenekler, ['Bir', 'İki', 'Üç', 'Dört', 'Beş']);
});
test("sayfa başlığı son seçeneğe eklenmez", () => {
  const r = soruAyristirHtml(`${question()}<h2>ÖRNEK KİTAPÇIK – SAYFA 2</h2><p>Sayfa 2 / 4</p>${question(2)}`);
  assert.equal(r.sorular[0].secenekler[4], 'Seçenek 5');
});
test("açık anahtar korunur, anahtarsız soru null kalır", () => {
  assert.equal(soruAyristirHtml(`${question()}<p>Cevap Anahtarı</p><p>1 D</p>`).sorular[0].dogruIndex, 3);
  assert.equal(soruAyristirHtml(question()).sorular[0].dogruIndex, null);
});
test("beş ayrı çıplak A–E hücresi yapısal kanıtla seçenek olur", () => {
  const rows = letters.map((c,i) => `<tr><td></td><td><p>${c}</p></td><td><p>Örnek ${i+1}</p></td></tr>`).join('');
  const q = soruAyristirHtml(`<table><tr><td>63.</td><td><p>Hangi şekil uygundur?</p><p><img src="${image}"></p></td></tr>${rows}</table>`).sorular[0];
  assert.equal(q.secenekler.length, 5);
  assert.deepEqual(q.gorseller, [image]);
  assert.equal(q.aktarimEngelleri?.length, 0);
});
test("numarası Word dönüşümünde kaybolmuş beşli liste soru kanıtıyla seçenek olur", () => {
  const q = soruAyristirHtml(`<p>3. Uygun örneği seçiniz.</p><ol><li>İlk örnek</li><li>İkinci örnek</li><li>D-örneği</li><li>Dördüncü örnek</li><li>Son örnek</li></ol>`).sorular[0];
  assert.deepEqual(q.secenekler, ['İlk örnek','İkinci örnek','D-örneği','Dördüncü örnek','Son örnek']);
  assert.equal(q.aktarimEngelleri?.length, 0);
});
test("beş maddelik kapak yönergesi kendi başına soru olmaz", () => {
  assert.equal(soruAyristirHtml(`<ol>${letters.map(c=>`<li>Yönerge ${c}</li>`).join('')}</ol>${question()}`).sorular.length,1);
});
test("sınavın açık bitiş mesajı E seçeneğine katılmaz", () => {
  const q = soruAyristirHtml(`${question()}<p>Sınav bitmiştir. Başarılar dileriz.</p>`).sorular[0];
  assert.equal(q.secenekler[4], 'Seçenek 5');
  assert.equal(q.aktarimEngelleri?.length, 0);
});
test("sayısal kök içi liste yeni soru veya seçenek sayılmaz", () => {
  const r = soruAyristirHtml(`<p>8. Hangi ifade uygundur?</p><ol type="1"><li>İlk koşul</li><li>İkinci koşul</li></ol>${choices()}`);
  assert.equal(r.sorular.length, 1);
  assert.match(r.sorular[0].kok, /1\. İlk koşul\n2\. İkinci koşul/);
});
test("soru kapsayıcısında numaradan önceki veri tablosunun sahibi bellidir", () => {
  const q = soruAyristirHtml(`<table><tr><td>${dataTable}<p>7. Hangi örnek uygundur?</p>${choices()}</td></tr></table>`).sorular[0];
  assert.equal(q.no, 7);
  assert.match(q.kokHtml ?? '', /<table/);
  assert.equal(q.aktarimEngelleri?.length, 0);
});
test("iki soru arasındaki sahipsiz görsel her iki adayı engeller", () => {
  const r = soruAyristirHtml(`${question()}<img src="${image}">${question(2)}`);
  r.sorular.forEach(blocked);
  assert.equal(r.ozet?.gorselSayisi, 1);
});
test("üst düzey Word nesnesi sessizce kaybolmaz", () => {
  const q = soruAyristirHtml(`<object data="file:///example.bin"></object>${question()}`).sorular[0];
  blocked(q);
});
test("engellenmiş seçenek resmi özette bir kez sayılır ve köke taşınmaz", () => {
  const r = soruAyristirHtml(`<p>1. Uygun örneği seçiniz.</p><p>A) Bir <img src="${image}"></p>${choices().replace('<p>A) Seçenek 1</p>', '')}`);
  assert.equal(r.ozet?.gorselSayisi, 1);
  assert.equal(r.sorular[0].gorseller.length, 0);
  blocked(r.sorular[0]);
});
test("son bağımsız kısa kapanış dileği atlanır", () => {
  const q = soruAyristirHtml(`${question()}<p>Tüm katılımcılara başarılar diliyoruz.</p>`).sorular[0];
  assert.equal(q.aktarimEngelleri?.length, 0);
});
test("başarı sözcüğü soru/seçenekte filtrelenmez ve bilinmeyen dipnot engelli kalır", () => {
  const r = soruAyristirHtml(`<p>1. Başarı nasıl değerlendirilir?</p>${choices()}<p>Son ek açıklama</p>`);
  assert.match(r.sorular[0].kok, /Başarı nasıl/);
  blocked(r.sorular[0]);
  const table = `<table><tr><td>1.</td><td><p>Hangi başarı örneği uygundur?</p>${choices()}<p>Başarılar diliyoruz.</p></td></tr></table>`;
  assert.equal(soruAyristirHtml(table).sorular[0].secenekler[4], 'Seçenek 5 Başarılar diliyoruz.');
});
test("sayısal listede gerçek sorular iç harf listeleriyle tanınır", () => {
  const html = `<ol>${[1,2].map(n=>`<li><p>Uygun ${n}. örneği seçiniz.</p><ol type="a">${letters.map(c=>`<li>Örnek ${c}</li>`).join('')}</ol></li>`).join('')}</ol>`;
  const r = soruAyristirHtml(html);
  assert.deepEqual(r.sorular.map(q=>q.no), [1,2]);
  r.sorular.forEach(q=>assert.equal(q.secenekler.length,5));
});
test("tek konu sözcüğü sahipsiz veri tablosunu kapak diye yok etmez", () => {
  const q = soruAyristirHtml(`<table><tr><td>Örnek adı</td><td>Ölçüm</td></tr></table>${question()}`).sorular[0];
  blocked(q);
  assert.match(q.kokHtml ?? '', /<table/);
});

for (const [name, media, count] of [
  ['gömülü resim', `<img src="${image}">`, 1],
  ['eksik resim', '<img>', 0],
  ['desteklenmeyen nesne', '<object></object>', 0],
  ['ayrı paragrafta resim', `<p><img src="${image}"></p>`, 1],
] as const) test(`ayrı seçenek işaret hücresindeki ${name} kaybolmaz`, () => {
  const marker = name === 'ayrı paragrafta resim' ? `<p>A)</p>${media}` : `A)${media}`;
  const html = `<table><tr><td>1.</td><td>Hangi örnek uygundur?</td></tr><tr><td>${marker}</td><td>İlk seçenek</td></tr>${letters.slice(1).map(c=>`<tr><td>${c})</td><td>Örnek ${c}</td></tr>`).join('')}</table>`;
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 1);
  assert.deepEqual(r.sorular[0].secenekler, ['İlk seçenek', ...letters.slice(1).map(c=>`Örnek ${c}`)]);
  blocked(r.sorular[0]);
  assert.equal(r.ozet?.gorselSayisi, count);
  assert.equal(r.sorular[0].gorseller.length, 0);
  assert.equal(r.sorular[0].kokHtml?.includes('<img') ?? false, false);
});

for (const tag of ['video', 'embed', 'iframe', 'canvas', 'math', 'w:object']) test(`boş yerleşim hücresindeki ${tag} engeli korunur`, () => {
  const media = tag === 'video' ? '<video src="https://example.com/video.mp4"></video>' : `<${tag}></${tag}>`;
  const r = soruAyristirHtml(`<table><tr><td>1.</td><td><p>Hangi örnek uygundur?</p>${choices()}</td><td>${media}</td></tr></table>`);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].secenekler.length, 5);
  blocked(r.sorular[0]);
  assert.match(r.sorular[0].aktarimEngelleri?.join(' ') ?? '', /Desteklenmeyen içerik/);
});
test("gerçekten boş yerleşim ara hücreleri engel üretmez", () => {
  const q = soruAyristirHtml(`<table><tr><td> </td><td>1.</td><td><p>Hangi örnek uygundur?</p>${choices()}</td><td><p><br></p></td></tr></table>`).sorular[0];
  assert.equal(q.secenekler.length, 5);
  assert.equal(q.aktarimEngelleri?.length, 0);
});

for (const tail of [
  'Bu örnekte başarılar hangi etkene bağlıdır?',
  'Bu örnekte başarılar farklı etkenlere bağlıdır.',
  'Başarı dilekleri örneğin başlığında yer alır.',
]) test(`kapanış olmayan başarı cümlesi engelli kalır: ${tail}`, () => {
  const r = soruAyristirHtml(`${question()}<p>${tail}</p>`);
  assert.equal(r.sorular.length, 1);
  blocked(r.sorular[0]);
  assert.equal(r.sorular[0].secenekler[4], 'Seçenek 5');
  assert.ok(r.sorular[0].aktarimEngelleri?.some(message=>message.includes(tail)));
});
for (const tail of ['Başarılar dileriz.', 'Hepinize başarılar diliyoruz.', 'Başarı dileklerimizle.']) test(`tam kapanış dileği kabul edilir: ${tail}`, () => {
  const q = soruAyristirHtml(`${question()}<p>${tail}</p>`).sorular[0];
  assert.equal(q.aktarimEngelleri?.length, 0);
  assert.equal(q.secenekler[4], 'Seçenek 5');
});
test("paragraf olmayan ve soru içeren dilek kapanış sayılmaz", () => {
  for (const tail of ['<div>Başarılar dileriz.</div>', '<p>Başarılar dileriz?</p>']) {
    blocked(soruAyristirHtml(`${question()}${tail}`).sorular[0]);
  }
});

test("başlık biçimindeki numaralı soru ve kendi resmi korunur", () => {
  const r = soruAyristirHtml(`<h2>1. Hangi örnek uygundur?<img src="${image}"></h2>${choices()}`);
  assert.equal(r.sorular.length, 1);
  const q = r.sorular[0];
  assert.equal(q.no, 1);
  assert.equal(q.kok, 'Hangi örnek uygundur?');
  assert.deepEqual(q.secenekler, letters.map((_,i)=>`Seçenek ${i+1}`));
  assert.deepEqual(q.gorseller, [image]);
  assert.equal(r.ozet?.gorselSayisi, 1);
  assert.equal((q.kokHtml?.match(/<img/g) ?? []).length, 1);
  assert.equal(q.aktarimEngelleri?.length, 0);
});
test("soru işaretsiz numaralı başlık beş seçenek kanıtıyla korunur", () => {
  const r = soruAyristirHtml(`<h3>2. Uygun örneği seçiniz.</h3>${choices()}`);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].no, 2);
  assert.equal(r.sorular[0].secenekler.length, 5);
});
test("başlık biçimindeki seçenekler numaralı kökün aday kanıtıdır", () => {
  const html = `<h3>3. Uygun örneği seçiniz.</h3>${letters.map((c,i)=>`<h4>${c}) Seçenek ${i+1}</h4>`).join('')}`;
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].secenekler.length, 5);
  assert.equal(r.sorular[0].aktarimEngelleri?.length, 0);
});
for (const heading of [
  '<h2>ÖRNEK KİTAPÇIK<video></video></h2>',
  `<h2>ÖRNEK KİTAPÇIK<img src="${image}"></h2>`,
  '<h2>1. Hangi örnek uygundur?<canvas></canvas></h2>',
]) test(`zengin başlık içeriği sessizce atılmaz: ${heading.slice(0,30)}`, () => {
  const numbered = heading.includes('1.');
  const r = soruAyristirHtml(`${heading}${numbered ? choices() : question()}`);
  assert.equal(r.sorular.length, 1);
  blocked(r.sorular[0]);
  if (heading.includes('<img')) assert.equal(r.ozet?.gorselSayisi, 1);
});

test("şık harfi olmayan 5 ardışık paragraf, toplu A anahtarı cümlesi ve Saygılarımla kapanışı eksiksiz ayrıştırılır", () => {
  const html = "<p>2026-2027 tıp fakültesi dönem 1 hekimliğe ilk adım soruları</p>"
    + "<p>1. Bir hekim yas tepkilerini değerlendirirken bu yaklaşımın temel gerekçesi aşağıdakilerden hangisidir?</p>"
    + "<p>Yas süreci kişiye özgüdür ve birden fazla etkenden etkilenir.</p>"
    + "<p>Yasın şiddetini esas olarak ölümün gerçekleştiği koşullar belirler.</p>"
    + "<p>Önceki kayıplar yeni bir kayıp karşısında verilen tepkileri etkilemez.</p>"
    + "<p>Sosyal destek yalnızca yasın davranışsal belirtilerini etkiler.</p>"
    + "<p>Yasın şiddeti kaybedilen kişiyle ilişkinin niteliğinden bağımsızdır.</p>"
    + "<p>2. Kötü haber verme yaklaşımı açısından hekimin öncelikle değerlendirmesi gereken konu aşağıdakilerden hangisidir?</p>"
    + "<p> Hastanın mevcut durumla ilgili algısı ve ne bildiği</p>"
    + "<p> Hastaya tüm tedavi seçeneklerinin ayrıntılı biçimde açıklanması</p>"
    + "<p> Hastanın tedaviyi kabul ettiğine ilişkin yazılı onam alınması</p>"
    + "<p> Hastanın ailesinin tanıyı hastadan önce öğrenmesinin sağlanması</p>"
    + "<p> Hastanın görüşmeden hemen sonra psikiyatrik değerlendirmeye yönlendirilmesi</p>"
    + "<p>Tüm soruların yanıtları A şıkkı olarak düzenlenmiştir.</p>"
    + "<p>Saygılarımla.</p>";
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 2);
  assert.equal(r.anahtarVar, true);
  for (const q of r.sorular) {
    assert.equal(q.secenekler.length, 5);
    assert.equal(q.dogruIndex, 0);
    assert.deepEqual(q.aktarimEngelleri, []);
    assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  }
  assert.equal(r.sorular[0].secenekler[0], "Yas süreci kişiye özgüdür ve birden fazla etkenden etkilenir.");
  assert.equal(r.sorular[1].secenekler[0], "Hastanın mevcut durumla ilgili algısı ve ne bildiği");
});

test("madde imli 5 elemanlı UL listesi soru kökünden sonra seçenek olur", () => {
  const html = "<p>1. Hangi yaklaşım uygundur?</p><ul>"
    + letters.map((c) => `<li>Seçenek ${c}</li>`).join("")
    + "</ul>";
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 1);
  assert.deepEqual(r.sorular[0].secenekler, letters.map((c) => `Seçenek ${c}`));
  assert.deepEqual(r.sorular[0].aktarimEngelleri, []);
  assert.equal(aktarilabilirSoru(onizSoruYap(r.sorular[0])), true);
});

const etiketsizSiklar = (ek = "") => Array.from({ length: 5 }, (_, i) => `<p>Seçenek metni ${ek}${i + 1}</p>`).join("");

test("belge sonundaki bitişik ve ayraçlı sıra cevap anahtarı tüm sorulara eşlenir", () => {
  const kucukHarf = letters.map((c, i) => `<p>${c.toLowerCase()}) Şık ${i + 1}</p>`).join("");
  const html = "<p>2026-2027 Deneme Sınavı</p>"
    + `<p>1. Birinci sentetik soru hangisidir?</p>${etiketsizSiklar("A")}`
    + `<p>3. İkinci sentetik soru hangisidir?</p>${etiketsizSiklar("B")}`
    + `<p>4. Üçüncü sentetik soru hangisidir?</p>${kucukHarf}`
    + `<p>5. Dördüncü sentetik soru hangisidir?</p>${kucukHarf}`
    + `<p>6. Öncüllü son soru hangisidir?</p><p>İlk öncül</p><p>İkinci öncül</p><p>Üçüncü öncül</p>${kucukHarf}`
    + "<p>aabca</p>";
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 5);
  assert.equal(r.anahtarVar, true);
  assert.deepEqual(r.sorular.map((q) => q.dogruIndex), [0, 0, 1, 2, 0]);
  assert.equal(r.sorular.every((q) => aktarilabilirSoru(onizSoruYap(q))), true);

  const dortlu = [1, 2, 3].map((no) => `<p>${no}. Dört şıklı örnek ${no} nedir?</p>${choices(4)}`).join("");
  const r4 = soruAyristirHtml(`${dortlu}<p>A C D</p>`);
  assert.equal(r4.sorular.length, 3);
  assert.equal(r4.anahtarVar, true);
  assert.deepEqual(r4.sorular.map((q) => q.dogruIndex), [0, 2, 3]);
  assert.equal(r4.sorular.every((q) => aktarilabilirSoru(onizSoruYap(q))), true);

  const tireli = [1, 2, 3, 4].map((no) => question(no)).join("") + "<p>a-c-b-d</p>";
  const rt = soruAyristirHtml(tireli);
  assert.equal(rt.anahtarVar, true);
  assert.deepEqual(rt.sorular.map((q) => q.dogruIndex), [0, 2, 1, 3]);
  assert.equal(rt.sorular.every((q) => aktarilabilirSoru(onizSoruYap(q))), true);
});

test("uyumsuz sıra cevap anahtarı veya 4 şıklı soruda E harfi anahtar sayılmaz; açık anahtar ezilmez", () => {
  const uyumsuz = soruAyristirHtml(`${question(1)}${question(2)}<p>abc</p>`);
  assert.equal(uyumsuz.anahtarVar, false);
  blocked(uyumsuz.sorular[1]);

  const dortluE = [1, 2].map((no) => `<p>${no}. Dört şıklı örnek ${no} nedir?</p>${choices(4)}`).join("") + "<p>AE</p>";
  const r4e = soruAyristirHtml(dortluE);
  assert.equal(r4e.anahtarVar, false);
  blocked(r4e.sorular[1]);

  const acik = soruAyristirHtml(`${question(1)}${question(2)}<p>ab</p><p>Cevap Anahtarı</p><p>1 D</p><p>2 E</p>`);
  assert.deepEqual(acik.sorular.map((q) => q.dogruIndex), [3, 4]);
});

test("boşluk doldurma ve soru işaretsiz köklerden sonra 5 etiketsiz paragraf seçenek olur", () => {
  const html = "<p>1. Birinci soru nedir?</p>" + etiketsizSiklar("1-")
    + "<p>2. Bir ölçümün temel birimine “________” denir.</p>" + etiketsizSiklar("2-")
    + "<p>3. Birinci değer ……… iken ikinci değer ……… olur. En uygun eşleşme hangisidir?</p>" + etiketsizSiklar("3-");
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 3);
  assert.deepEqual(r.sorular.map((q) => q.no), [1, 2, 3]);
  for (const q of r.sorular) {
    assert.equal(q.secenekler.length, 5);
    assert.deepEqual(q.aktarimEngelleri, []);
    assert.equal(aktarilabilirSoru(onizSoruYap(q)), true);
  }

  const listeHtml = "<ol><li>Bir ölçümün temel birimine “________” denir.<ul>"
    + letters.map((c) => `<li>Liste seçeneği ${c}</li>`).join("")
    + "</ul></li></ol>";
  const rl = soruAyristirHtml(listeHtml);
  assert.equal(rl.sorular.length, 1);
  assert.equal(rl.sorular[0].secenekler.length, 5);
  assert.deepEqual(rl.sorular[0].aktarimEngelleri, []);
  assert.equal(aktarilabilirSoru(onizSoruYap(rl.sorular[0])), true);
});

test("numarasız sorular şık kanıtıyla ayrı soru olarak tanınır; yalnız kalan soru cümlesi engelli kalır", () => {
  const karma = "<p>1. İlk numaralı soru nedir?</p>" + etiketsizSiklar("K1-")
    + "<p>2. İkinci numaralı soru nedir?</p>" + etiketsizSiklar("K2-")
    + "<p>Bir ölçümün temel birimine “________” denir.</p>" + etiketsizSiklar("K3-")
    + "<p>Dördüncü numarasız soru aşağıdakilerden hangisidir?</p>" + etiketsizSiklar("K4-");
  const rk = soruAyristirHtml(karma);
  assert.deepEqual(rk.sorular.map((q) => q.no), [1, 2, 3, 4]);
  assert.equal(rk.sorular.every((q) => q.secenekler.length === 5 && aktarilabilirSoru(onizSoruYap(q))), true);

  const tamNumarasiz = "<p>İlk numarasız soru hangisidir?</p>" + etiketsizSiklar("N1-")
    + "<p>İkinci numarasız soru hangisidir?</p>" + etiketsizSiklar("N2-");
  const rn = soruAyristirHtml(tamNumarasiz);
  assert.deepEqual(rn.sorular.map((q) => q.no), [1, 2]);
  assert.equal(rn.sorular.every((q) => q.secenekler.length === 5 && aktarilabilirSoru(onizSoruYap(q))), true);

  const onculVeEtiketli = "<p>Verilen öncüllerden hangileri doğrudur?</p><p>I. Birinci öncül</p><p>II. İkinci öncül</p>" + choices();
  const ro = soruAyristirHtml(onculVeEtiketli);
  assert.equal(ro.sorular.length, 1);
  assert.equal(ro.sorular[0].no, 1);
  assert.match(ro.sorular[0].kok, /I\. Birinci öncül\nII\. İkinci öncül/);
  assert.equal(aktarilabilirSoru(onizSoruYap(ro.sorular[0])), true);

  const sahipsiz = soruAyristirHtml(`${question()}<p>Bu değer hangi etkene bağlıdır?</p>`);
  assert.equal(sahipsiz.sorular.length, 1);
  blocked(sahipsiz.sorular[0]);
});

test("çift ayraçlı soru ve şık etiketleri ayraç kalıntısı bırakmadan ayrıştırılır", () => {
  const html = "<p>1.) Birinci örnek nedir?</p>"
    + "<p>A.) Seçenek bir</p><p>B-) Seçenek iki</p><p>c.) Seçenek üç</p><p>d-) Seçenek dört</p><p>E.) Seçenek beş</p>"
    + "<p>2-) İkinci örnek nedir?</p>"
    + "<p>A.) Altı</p><p>B-) Yedi</p><p>C.) Sekiz</p><p>D-) Dokuz</p><p>E.) On</p>";
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 2);
  assert.deepEqual(r.sorular.map((q) => [q.no, q.kok]), [
    [1, "Birinci örnek nedir?"],
    [2, "İkinci örnek nedir?"],
  ]);
  assert.deepEqual(r.sorular[0].secenekler, ["Seçenek bir", "Seçenek iki", "Seçenek üç", "Seçenek dört", "Seçenek beş"]);
  assert.deepEqual(r.sorular[1].secenekler, ["Altı", "Yedi", "Sekiz", "Dokuz", "On"]);
  assert.equal(r.sorular.every((q) => aktarilabilirSoru(onizSoruYap(q))), true);
});

test("eğik çizgi ve tireli soru/şık etiketleri (1/, 1-, a/, A-, a., a)) ayrıştırılır", () => {
  const html = ""
    + "<p>1/ Birinci örnek nedir?</p>"
    + "<p>a/ İlk seçenek</p><p>b/ İkinci seçenek</p><p>c / Üçüncü seçenek</p><p>d/ Dördüncü seçenek</p><p>e/ Beşinci seçenek</p>"
    + "<p>2 / İkinci örnek nedir?</p>"
    + "<p>A/ Seçenek A</p><p>B/ Seçenek B</p><p>C/ Seçenek C</p><p>D/ Seçenek D</p><p>E/ Seçenek E</p>"
    + "<p>3/Başlangıç sorusu hangisidir?</p>"
    + "<p>a/Bitişik A</p><p>b/Bitişik B</p><p>c/Bitişik C</p><p>d/Bitişik D</p><p>e/Bitişik E</p>"
    + "<p>4- Tireli soru nedir?</p>"
    + "<p>A- Bir</p><p>B- İki</p><p>C- Üç</p><p>D- Dört</p><p>E- Beş</p>"
    + "<p>5 \u2013 En-tire soru nedir?</p>"
    + "<p>a. Nokta A</p><p>b. Nokta B</p><p>c) Parantez C</p><p>d\u2013 En-tire D</p><p>e/ Eğik E</p>"
    + "<p>Soru 6/ Satır içi seçenekler nedir?</p>"
    + "<p>A/ bir B/ iki C/ üç D/ dört E/ beş</p>"
    + "<p>Cevap Anahtarı</p>"
    + "<p>1/A 2/C 3 / D 4-B 5\u2013E 6/A</p>";
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 6);
  assert.deepEqual(r.sorular.map((q) => [q.no, q.kok]), [
    [1, "Birinci örnek nedir?"],
    [2, "İkinci örnek nedir?"],
    [3, "Başlangıç sorusu hangisidir?"],
    [4, "Tireli soru nedir?"],
    [5, "En-tire soru nedir?"],
    [6, "Satır içi seçenekler nedir?"],
  ]);
  assert.deepEqual(r.sorular[0].secenekler, ["İlk seçenek", "İkinci seçenek", "Üçüncü seçenek", "Dördüncü seçenek", "Beşinci seçenek"]);
  assert.deepEqual(r.sorular[1].secenekler, ["Seçenek A", "Seçenek B", "Seçenek C", "Seçenek D", "Seçenek E"]);
  assert.deepEqual(r.sorular[2].secenekler, ["Bitişik A", "Bitişik B", "Bitişik C", "Bitişik D", "Bitişik E"]);
  assert.deepEqual(r.sorular[3].secenekler, ["Bir", "İki", "Üç", "Dört", "Beş"]);
  assert.deepEqual(r.sorular[4].secenekler, ["Nokta A", "Nokta B", "Parantez C", "En-tire D", "Eğik E"]);
  assert.deepEqual(r.sorular[5].secenekler, ["bir", "iki", "üç", "dört", "beş"]);
  assert.deepEqual(r.sorular.map((q) => q.dogruIndex), [0, 2, 3, 1, 4, 0]);
  assert.equal(r.sorular.every((q) => aktarilabilirSoru(onizSoruYap(q))), true);
});

test("kesir, sayfa numarası ve oran/birim eğik çizgileri soru veya şık sayılmaz", () => {
  const html = ""
    + "<p>1. Bir çözelti hazırlanırken</p>"
    + "<p>1/ml çözelti hazırlanır.</p>"
    + "<p>1/mol başına enerji verir.</p>"
    + "<p>1/2 oranında artar ve sonuç ne olur?</p>"
    + "<p>Sayfa 2 / 4</p>"
    + "<p>2 / 4</p>"
    + "<p>A/B testi sonucu</p>"
    + "<p>c/s oranı ölçülür</p>"
    + "<p>A) Birinci değer A/B testi B) İkinci değer c/s oranı C) Üçüncü değer</p>"
    + "<p>d/dk hızında değişir</p>"
    + "<p>D) Dördüncü değer E) Beşinci değer</p>";
  const r = soruAyristirHtml(html);
  assert.equal(r.sorular.length, 1);
  assert.equal(r.sorular[0].no, 1);
  assert.match(r.sorular[0].kok, /1\/ml çözelti hazırlanır/);
  assert.match(r.sorular[0].kok, /1\/mol başına enerji verir/);
  assert.match(r.sorular[0].kok, /1\/2 oranında artar/);
  assert.match(r.sorular[0].kok, /A\/B testi sonucu/);
  assert.match(r.sorular[0].kok, /c\/s oranı ölçülür/);
  assert.equal(r.sorular[0].secenekler.length, 5);
  assert.equal(r.sorular[0].secenekler[0], "Birinci değer A/B testi");
  assert.equal(r.sorular[0].secenekler[1], "İkinci değer c/s oranı");
  assert.match(r.sorular[0].secenekler[2], /^Üçüncü değer d\/dk hızında değişir$/);
  assert.deepEqual(r.sorular[0].aktarimEngelleri, []);
});
