import { createRequire } from "node:module";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { wordDosyasiniOku } from "./aktarim/dosya-oku";
import { kitapcikDocx } from "./kitapcik-docx";
import type { EvrakSoru, Kitapcik, SinavGirdi } from "./tipler";

// mammoth node ortamında ArrayBuffer için tarayıcı unzip yolunu kullanır.
const require = createRequire(import.meta.url);
require("mammoth/lib/unzip").openZip = require("mammoth/browser/unzip").openZip;

// 1x1 geçerli PNG (IHDR genişlik=1, yükseklik=1).
const PNG_DATA =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

function ornekSinav(): SinavGirdi {
  const sorular: EvrakSoru[] = Array.from({ length: 6 }, (_, i) => ({
    kaynakSoruId: i + 1,
    kokHtml:
      i === 0
        ? '<p><strong>DEĞİLDİR</strong> <u>YANLIŞTIR</u> <em>in vitro</em> H<sub>2</sub>O Ca<sup>2+</sup> α-heliks µm</p>'
        : i === 1
          ? `<p>Şekildeki yapı hangisidir?</p><img src="${PNG_DATA}"><img src="https://example.com/dis.png"><script>alert(1)</script>`
          : i === 2
            ? '<p>Tabloyu inceleyiniz?</p><table><tr><th colspan="2">Ölçüm</th></tr><tr><td rowspan="2">Grup A</td><td>10</td></tr><tr><td>20</td></tr></table>'
            : `<p>Sentetik soru ${i + 1} nedir?</p>`,
    secenekler: Array.from({ length: 5 }, (_, s) => ({ html: `<p>Şık ${i + 1}-${s}</p>`, dogru: s === 0 })),
    siklariKaristirma: true,
    grupAnahtari: i >= 3 && i <= 5 ? "g" : null,
    grupSira: i >= 3 && i <= 5 ? i - 3 : null,
    grupOrtakHtml: i >= 3 && i <= 5 ? "<p>Ortak vaka açıklaması</p>" : null,
  }));

  return {
    dersId: 1,
    ad: "Ara Sınav",
    tarih: "2026-12-15",
    sureDakika: 60,
    sikSayisi: 5,
    kapak: {
      ustSatirlar: ["T.C.", "ÖRNEK ÜNİVERSİTESİ", "DİŞ HEKİMLİĞİ FAKÜLTESİ"],
      sinavAdi: "Ara Sınav",
      tarih: "15.12.2026",
      sureDakika: 60,
      yonergeler: ["Her sorunun {N} seçeneği vardır.", "Sınav süresi {S} dakikadır."],
    },
    sorular,
    kitapciklar: [],
  };
}

const kitapcik: Kitapcik = {
  harf: "B",
  ogeler: [0, 1, 2, 3, 4, 5].map((soruSira) => ({
    soruSira,
    sikDizilimi: [4, 3, 2, 1, 0],
    dogruHarf: "E",
  })),
};

describe("kitapcikDocx", () => {
  it("geçerli OOXML Word arşivi, kapak, 2 sütun, biçim, tablo, görsel ve grup üretir", async () => {
    const baytlar = await kitapcikDocx(ornekSinav(), "Tıbbi Biyoloji", kitapcik);
    expect(baytlar.slice(0, 4)).toEqual(new Uint8Array([0x50, 0x4b, 0x03, 0x04]));

    const zip = await JSZip.loadAsync(baytlar);
    for (const yol of [
      "[Content_Types].xml",
      "_rels/.rels",
      "word/document.xml",
      "word/styles.xml",
      "word/_rels/document.xml.rels",
      "word/media/image1.png",
    ]) {
      expect(zip.file(yol)).not.toBeNull();
    }

    const docXml = await zip.file("word/document.xml")!.async("string");
    const relsXml = await zip.file("word/_rels/document.xml.rels")!.async("string");

    // Kapak alanları
    expect(docXml).toContain("ÖRNEK ÜNİVERSİTESİ");
    expect(docXml).toContain("Tıbbi Biyoloji");
    expect(docXml).toContain("Ara Sınav");
    expect(docXml).toContain("KİTAPÇIK TÜRÜ: B");
    expect(docXml).toContain("Her sorunun 5 seçeneği vardır.");
    expect(docXml).toContain("Sınav süresi 60 dakikadır.");

    // 2 sütunlu soru bölümü ve sayfa bölünme koruması
    expect(docXml).toContain('w:cols w:num="2"');
    expect(docXml).toContain("<w:keepLines/>");
    expect(docXml).toContain("<w:keepNext/>");

    // Karıştırılmış şık ve grup numaraları
    expect(docXml).toContain("1.");
    expect(docXml).toContain("A)");
    expect(docXml).toContain("Şık 1-4");
    expect(docXml).toContain("4-6. soruları aşağıdaki metne göre yanıtlayınız.");
    expect(docXml).toContain("Ortak vaka açıklaması");

    // Zengin biçim ve özel karakterler
    expect(docXml).toContain("<w:b/>");
    expect(docXml).toContain('<w:u w:val="single"/>');
    expect(docXml).toContain("<w:i/>");
    expect(docXml).toContain('<w:vertAlign w:val="subscript"/>');
    expect(docXml).toContain('<w:vertAlign w:val="superscript"/>');
    expect(docXml).toContain("α-heliks µm");

    // Tablo (colspan + rowspan)
    expect(docXml).toContain("<w:tbl>");
    expect(docXml).toContain('<w:gridSpan w:val="2"/>');
    expect(docXml).toContain('<w:vMerge w:val="restart"/>');

    // Gömülü görsel bağlantısı ve XSS/dış kaynak temizliği
    expect(docXml).toContain("<w:drawing>");
    expect(relsXml).toContain("media/image1.png");
    expect(docXml).not.toContain("https://example.com");
    expect(docXml).not.toContain("alert(1)");
  });

  it("üretilen .docx dosyası kendi Word okuyucumuzla geri okunabilir", async () => {
    const baytlar = await kitapcikDocx(ornekSinav(), "Tıbbi Biyoloji", kitapcik);
    const kopya = new Uint8Array(baytlar.byteLength);
    kopya.set(baytlar);
    const dosya = new File([kopya.buffer], "Kitapcik B.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const okuma = await wordDosyasiniOku(dosya, async () => {
      throw new Error("EMF beklenmiyor");
    });
    expect(okuma.ok).toBe(true);
    if (!okuma.ok) return;
    expect(okuma.sorular.length).toBeGreaterThanOrEqual(6);
    expect(okuma.sorular[0].secenekler[0]).toBe("Şık 1-4");
  });
});
