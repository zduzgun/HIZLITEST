// Dosya -> önizleme hattı. Bütün Word dosyaları test içinde sentetik üretilir.
import { describe, expect, it, vi } from "vitest";
import { strToU8 } from "fflate";
import { createRequire } from "node:module";
import { numberedDocx, wordP } from "./test-docx-fixture";
import { htmliOku, metniOku, wordDosyasiniOku } from "./dosya-oku";
import { onizdenSoruGirdisi } from "./kayda-cevir";
import { onizSoruYap } from "./soru-aktarim-onizleme";

// mammoth node'da ArrayBuffer'ı tarayıcı yolundan açsın (MediCalender testindeki ayar).
const require = createRequire(import.meta.url);
require("mammoth/lib/unzip").openZip = require("mammoth/browser/unzip").openZip;

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const dosya = (ad: string, veri: ArrayBuffer | string, tur = DOCX) => new File([veri], ad, { type: tur });
const cevirmez = async () => { throw new Error("çağrılmamalı"); };

function soruParagraflari(no: number, sik = 5) {
  return [wordP(`${no}. Sentetik soru ${no} kökü nedir?`), ...["A", "B", "C", "D", "E"].slice(0, sik).map((h) => wordP(`${h}) seçenek ${no}${h}`))].join("");
}

/** İçinde EMF resim olan sentetik docx. */
function emfliDocx(): ArrayBuffer {
  const ns = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const resim = `<w:p><w:r><w:drawing><wp:inline ${ns}><wp:extent cx="900000" cy="450000"/><wp:docPr id="1" name="Resim 1"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="r.emf"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdResim"/></pic:blipFill><pic:spPr/></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  const govde = wordP("1. Şekildeki yapı hangisidir?") + resim + ["A", "B", "C", "D", "E"].map((h) => wordP(`${h}) yapı ${h}`)).join("");
  return numberedDocx(govde, "", "", {
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="emf" ContentType="image/x-emf"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    "word/_rels/document.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdResim" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/r.emf"/></Relationships>',
    "word/media/r.emf": strToU8("SENTETIK-EMF-BAYTLARI"),
  });
}

describe("wordDosyasiniOku", () => {
  it(".docx: sorular, anahtar ve varsayılan A", async () => {
    const govde = soruParagraflari(1) + soruParagraflari(2) + wordP("Cevap Anahtarı") + wordP("1-D");
    const r = await wordDosyasiniOku(dosya("deneme.docx", numberedDocx(govde)), cevirmez);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ad).toBe("deneme.docx");
    expect(r.sorular.map((s) => [s.no, s.dogruIndex, s.dogruKaynak])).toEqual([[1, 3, "anahtar"], [2, 0, "varsayilan"]]);
  });

  it(".doc uzantılı DOCX içeriğini okur", async () => {
    const veri = numberedDocx(soruParagraflari(1));
    const r = await wordDosyasiniOku(dosya("deneme.doc", veri, "application/msword"), cevirmez);
    expect(r).toMatchObject({
      ad: "deneme.doc",
      ok: true,
      sorular: [{ no: 1, secenekler: ["seçenek 1A", "seçenek 1B", "seçenek 1C", "seçenek 1D", "seçenek 1E"] }],
    });
  });

  it("a.exe.doc dosyasını DOCX içeriği geçerli olsa da reddeder", async () => {
    const veri = numberedDocx(soruParagraflari(1));
    const r = await wordDosyasiniOku(dosya("a.exe.doc", veri, "application/msword"), cevirmez);
    expect(r).toEqual({ ad: "a.exe.doc", ok: false, hata: "Geçersiz dosya adı." });
  });

  it("bozuk dosya diğerlerini durdurmaz", async () => {
    const [iyi, bozuk] = await Promise.all([
      wordDosyasiniOku(dosya("iyi.docx", numberedDocx(soruParagraflari(1))), cevirmez),
      wordDosyasiniOku(dosya("bozuk.docx", "PK\u0003\u0004 bu bir zip değil"), cevirmez),
    ]);
    expect(iyi.ok).toBe(true);
    expect(bozuk).toMatchObject({ ad: "bozuk.docx", ok: false });
    if (!bozuk.ok) expect(bozuk.hata).toMatch(/okunamadı/i);
  });

  it("Word olmayan uzantı reddedilir", async () => {
    const r = await wordDosyasiniOku(dosya("not.pdf", "x", "application/pdf"), cevirmez);
    expect(r).toMatchObject({ ok: false, hata: "Yalnız .docx, .doc ya da .txt dosyası okunabilir." });
  });

  it("doğrulama iletileri Türkçe karakterli", async () => {
    expect(await wordDosyasiniOku(dosya("bos.docx", ""), cevirmez)).toMatchObject({ ok: false, hata: "Boş dosya yüklenemez." });
    expect(await wordDosyasiniOku(dosya("bos.doc", ""), cevirmez)).toMatchObject({ ok: false, hata: "Boş dosya yüklenemez." });
    expect(await wordDosyasiniOku(dosya("zip-degil.docx", "merhaba"), cevirmez)).toMatchObject({ ok: false, hata: "Dosya geçerli bir Word (.docx) belgesi değil." });
  });

  it(".txt düz metin ayrıştırıcısından geçer", async () => {
    const metin = "1. Kök sorusu nedir?\nA) a\nB) b\nC) c\nD) d\nE) e\nCevap Anahtarı\n1-B";
    const r = await wordDosyasiniOku(dosya("sorular.txt", metin, "text/plain"), cevirmez);
    expect(r.ok && r.sorular[0].dogruIndex).toBe(1);
  });

  it("EMF resmi çeviriciden geçer", async () => {
    let gelen = "";
    const r = await wordDosyasiniOku(dosya("emf.docx", emfliDocx()), async (veri) => {
      gelen = new TextDecoder().decode(veri);
      return "data:image/png;base64,iVBORw0KGgo=";
    });
    expect(gelen).toBe("SENTETIK-EMF-BAYTLARI");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sorular[0].kokHtml).toContain("data:image/png;base64,iVBORw0KGgo=");
    expect(r.sorular[0].aktarimEngelleri).toEqual([]);
  });

  it("tarayıcıda (Buffer yokken) EMF baytları çeviriciye ulaşır", async () => {
    // WebView2'de Node'un Buffer'ı yoktur; Buffer.from çağrısı orada "Buffer is not defined" verir.
    // Yalnız mammoth'un resim okumasındaki çağrı bozulur; JSZip gibi diğer Node kullanımları etkilenmez.
    const asil = Buffer.from.bind(Buffer) as (...a: unknown[]) => Buffer;
    const casus = vi.spyOn(Buffer, "from").mockImplementation(((...args: unknown[]) => {
      if (/mammoth[\\/]lib[\\/]documents/.test(new Error().stack ?? "")) throw new ReferenceError("Buffer is not defined");
      return asil(...args);
    }) as typeof Buffer.from);
    let gelen = 0;
    try {
      const r = await wordDosyasiniOku(dosya("emf.docx", emfliDocx()), async (veri) => {
        gelen = veri.length;
        return "data:image/png;base64,iVBORw0KGgo=";
      });
      expect(gelen).toBe("SENTETIK-EMF-BAYTLARI".length);
      expect(r.ok && r.sorular[0].aktarimEngelleri).toEqual([]);
    } finally {
      casus.mockRestore();
    }
  });

  it("EMF çevrilemezse engel", async () => {
    const r = await wordDosyasiniOku(dosya("emf.docx", emfliDocx()), async () => { throw new Error("GDI hatası"); });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sorular[0].aktarimEngelleri.join(" ")).toMatch(/Görsel/);
    expect(r.uyarilar.join(" ")).toMatch(/EMF\/WMF/);
  });
});

describe("metniOku / htmliOku", () => {
  it("yapıştırılan HTML ve düz metin aynı sonucu verir", () => {
    const html = htmliOku("Yapıştırılan", "<p>1. Kök sorusu nedir?</p><p>A) a</p><p>B) b</p><p>C) c</p><p>D) d</p><p>E) e</p>");
    const metin = metniOku("Yazılan", "1. Kök sorusu nedir?\nA) a\nB) b\nC) c\nD) d\nE) e");
    expect(html.ok && html.sorular[0].secenekler).toEqual(metin.ok && metin.sorular[0].secenekler);
  });

  it("düz metinde boşluk doldurma kökü, numarasız soru ve sondaki sıra anahtarını ayrıştırır", () => {
    const metin = [
      "1. Birinci sentetik soru nedir?",
      "bir", "iki", "üç", "dört", "beş",
      "Bir ölçümün temel birimine “________” denir.",
      "birim a", "birim b", "birim c", "birim d", "birim e",
      "Son sentetik soru hangisidir?",
      "A) alfa", "B) beta", "C) gama", "D) delta", "E) epsilon",
      "bca",
    ].join("\n");
    const r = metniOku("duz.txt", metin);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sorular).toHaveLength(3);
    expect(r.sorular.map((s) => s.no)).toEqual([1, 2, 3]);
    expect(r.sorular.map((s) => s.dogruIndex)).toEqual([1, 2, 0]);
    expect(r.sorular.every((s) => s.aktarimEngelleri.length === 0)).toBe(true);
  });

  it("düz metinde 1/, 2 /, a/..e/ ve 1/B anahtarını kesir veya A/B oranını bozmadan okur", () => {
    const metin = [
      "1/ Bir çözeltide 1/2 oranında seyreltme ve A/B testi yapılırsa ne olur?",
      "a/ İlk değer",
      "b/ İkinci değer",
      "c/ Üçüncü değer",
      "d/ Dördüncü değer",
      "e/ Beşinci değer",
      "2 / İkinci örnek soru nedir?",
      "a/ alfa",
      "b/ beta",
      "c/ gama",
      "d/ delta",
      "e/ epsilon",
      "Cevap Anahtarı",
      "1/B 2/D",
    ].join("\n");
    const r = metniOku("egik.txt", metin);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sorular).toHaveLength(2);
    expect(r.sorular.map((s) => s.no)).toEqual([1, 2]);
    expect(r.sorular[0].secenekler.map((s) => s.slice(0, 1))).not.toContain("a");
    expect(r.sorular.map((s) => s.dogruIndex)).toEqual([1, 3]);
    expect(r.sorular.every((s) => s.aktarimEngelleri.length === 0)).toBe(true);
  });
});

describe("onizdenSoruGirdisi", () => {
  const html = "<p>1. H<sub>2</sub>O hangisidir?</p><p>A) Ca<sup>2+</sup> &lt;iyon&gt;</p><p>B) b</p><p>C) c</p><p>D) d</p><p>E) e</p>";

  it("şıkları kaçışlar, alt/üst simgeyi korur, doğru şıkkı taşır", () => {
    const r = htmliOku("x", html);
    if (!r.ok) throw new Error();
    const s = { ...r.sorular[0], dogruIndex: 2 };
    const g = onizdenSoruGirdisi(s, 7, 3, true);
    expect(g).toMatchObject({ id: null, dersId: 7, konuId: 3, siklariKaristirma: true, grupId: null, grupSira: null });
    expect(g.secenekler[0].html).toBe("<p>Ca<sup>2+</sup> &lt;iyon&gt;</p>");
    expect(g.secenekler.map((x) => x.dogru)).toEqual([false, false, true, false, false]);
    expect(g.kokHtml).toContain("<sub>2</sub>");
  });

  it("grup olarak saklanırsa ortak metinsiz kök kullanılır", () => {
    const s = onizSoruYap({
      no: 5, kok: "Vaka\nSoru", kokHtml: "<p>Vaka</p><p>Soru</p>", secenekler: ["a", "b", "c", "d", "e"], dogruIndex: 0,
      ortak: { ilk: 5, son: 6, html: "<p>Vaka</p>" }, ortaksizKokHtml: "<p>Soru</p>",
    });
    expect(onizdenSoruGirdisi(s, 1, null, false).kokHtml).toBe("<p>Soru</p>");
    expect(onizdenSoruGirdisi(s, 1, null, true).kokHtml).toBe("<p>Vaka</p><p>Soru</p>");
  });

  it("grupsuz kayıtta vaka metni kalır, numaralı yönerge satırı atılır", () => {
    const sik = ["A", "B", "C", "D", "E"].map((h) => `<p>${h}) ${h}</p>`).join("");
    const r = htmliOku("x", "<p>5-6. soruları aşağıdaki vakaya göre yanıtlayınız.</p><p>Vaka metni burada.</p>" +
      `<p>5. Birinci soru?</p>${sik}<p>6. İkinci soru?</p>${sik}`);
    if (!r.ok) throw new Error();
    const kok = onizdenSoruGirdisi(r.sorular[0], 1, null, true).kokHtml;
    expect(kok).toContain("Vaka metni burada.");
    expect(kok).toContain("Birinci soru?");
    expect(kok).not.toContain("soruları aşağıdaki");
  });

  it("biçimsiz tek satırlık kök paragrafa sarılır", () => {
    const r = metniOku("x", "1. Düz kök?\nA) a\nB) b\nC) c\nD) d\nE) e");
    if (!r.ok) throw new Error();
    expect(onizdenSoruGirdisi(r.sorular[0], 1, null, true).kokHtml).toBe("<p>Düz kök?</p>");
  });
});
