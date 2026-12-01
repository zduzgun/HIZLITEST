import { describe, expect, it } from "vitest";
import { guvenliHtml } from "./guvenli-html";
import { fontFaceCss } from "./yazi-tipi";
import { cevapAnahtariHtml, kitapcikHtml } from "./kitapcik-html";
import { guvenliDosyaAdi } from "./dosya-adi";
import type { EvrakSoru, Kitapcik, SinavGirdi } from "./tipler";

const RESIM = "data:image/png;base64,iVBORw0KGgo=";

function sinav(): SinavGirdi {
  const sorular: EvrakSoru[] = Array.from({ length: 12 }, (_, i) => ({
    kaynakSoruId: i + 1,
    kokHtml:
      i === 0
        ? "<p><strong>DEĞİLDİR</strong> <u>YANLIŞTIR</u> <em>in vitro</em> H<sub>2</sub>O Ca<sup>2+</sup> α-heliks µm</p>"
        : i === 1
          ? `<p>Resimli soru</p><img src="${RESIM}">`
          : `<p>Soru kökü ${i + 1}</p>`,
    secenekler: Array.from({ length: 5 }, (_, s) => ({ html: `<p>Şık ${i + 1}-${s}</p>`, dogru: s === 0 })),
    siklariKaristirma: true,
    grupAnahtari: i >= 6 && i <= 8 ? "g" : null,
    grupSira: i >= 6 && i <= 8 ? i - 6 : null,
    grupOrtakHtml: i >= 6 && i <= 8 ? "<p>Ortak vaka metni</p>" : null,
  }));
  return {
    dersId: 1,
    ad: "Ara Sınav",
    tarih: "2026-12-15",
    sureDakika: 60,
    kapak: {
      ustSatirlar: ["T.C.", "GİRESUN ÜNİVERSİTESİ", "DİŞ HEKİMLİĞİ FAKÜLTESİ"],
      sinavAdi: "Ara Sınav",
      tarih: "15.12.2026",
      sureDakika: 60,
      yonergeler: ["Her sorunun {N} seçeneği vardır, yalnız biri doğrudur.", "Sınav süresi {S} dakikadır."],
    },
    sikSayisi: 5,
    sorular,
    kitapciklar: [],
  };
}

// Grup (6,7,8) 4. sıradan başlar; geri kalanlar sırayla.
const sira = [0, 1, 2, 6, 7, 8, 3, 4, 5, 9, 10, 11];
const kitapcik: Kitapcik = {
  harf: "B",
  ogeler: sira.map((soruSira) => ({ soruSira, sikDizilimi: [4, 3, 2, 1, 0], dogruHarf: "E" })),
};

function belge(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

describe("guvenliHtml", () => {
  it("betik ve dış kaynak temizlenir", () => {
    const h = guvenliHtml(
      '<p onclick="x()">a<script>1</script><img src="https://x/y.png"><img src="data:image/png;base64,AA=="></p>',
    );
    expect(h).not.toMatch(/script|onclick|https:/);
    expect(h).toContain("data:image/png");
  });

  it("biçim etiketleri ve tablo kalır", () => {
    const h = guvenliHtml("<p><strong>a</strong><u>b</u><em>c</em><sub>2</sub><sup>3</sup></p><table><tr><td>x</td></tr></table>");
    for (const etiket of ["strong", "u", "em", "sub", "sup", "table", "td"]) expect(h).toContain(`<${etiket}>`);
  });

  it("stil özniteliği atılır", () => {
    expect(guvenliHtml('<p style="background:url(https://x)">a</p>')).not.toContain("style");
  });
});

describe("fontFaceCss", () => {
  it("gömülü yazı tipi greek alt kümesini içerir", () => {
    const css = fontFaceCss();
    expect(css).toMatch(/U\+0370/);
    expect(css).toContain("Noto Sans");
    expect(css).toMatch(/font-weight:\s*700/);
    expect(css).toMatch(/font-style:\s*italic/);
  });
});

describe("kitapcikHtml", () => {
  const html = kitapcikHtml(sinav(), "Anatomi", kitapcik);
  const d = belge(html);

  it("kapakta kitapçık türü ve yönergede şık sayısı", () => {
    const kapak = d.querySelector(".kapak")!.textContent!;
    expect(kapak).toContain("KİTAPÇIK TÜRÜ: B");
    expect(kapak).toContain("Her sorunun 5 seçeneği vardır");
    expect(kapak).toContain("Sınav süresi 60 dakikadır");
    expect(kapak).toContain("DİŞ HEKİMLİĞİ FAKÜLTESİ");
    expect(kapak).toContain("Anatomi");
  });

  it("sorular 1..n numaralı, şıklar A-E", () => {
    const sorular = [...d.querySelectorAll(".soru")];
    expect(sorular).toHaveLength(12);
    expect(sorular.map((s) => s.querySelector(".no")!.textContent)).toEqual(
      Array.from({ length: 12 }, (_, i) => `${i + 1}.`),
    );
    const harfler = [...sorular[0].querySelectorAll(".sik .harf")].map((h) => h.textContent);
    expect(harfler).toEqual(["A)", "B)", "C)", "D)", "E)"]);
  });

  it("şıklar dizilime göre basılır", () => {
    const ilk = d.querySelectorAll(".soru")[0];
    expect(ilk.querySelector(".sik")!.textContent).toContain("Şık 1-4");
  });

  it("grup yönergesi kitapçıktaki gerçek numaralarla", () => {
    const gruplar = d.querySelectorAll(".grup-baslik");
    expect(gruplar).toHaveLength(1);
    expect(gruplar[0].textContent).toContain("4-6. soruları aşağıdaki metne göre yanıtlayınız.");
    expect(gruplar[0].textContent).toContain("Ortak vaka metni");
  });

  it("biçim korunur", () => {
    for (const parca of ["<strong>DEĞİLDİR</strong>", "<u>YANLIŞTIR</u>", "<em>in vitro</em>", "<sub>2</sub>", "<sup>2+</sup>", "α-heliks", "µm"]) {
      expect(html).toContain(parca);
    }
  });

  it("resim gömülü", () => {
    expect(d.querySelectorAll(".soru")[1].querySelector("img")!.getAttribute("src")).toBe(RESIM);
  });

  it("resimler sayfaya sığacak şekilde sınırlanır", () => {
    expect(html).toMatch(/img\s*\{[^}]*max-width:\s*100%/);
    expect(html).toMatch(/img\s*\{[^}]*max-height:\s*120mm/);
  });

  it("uzun kelime ve geniş tablo sütundan taşmaz", () => {
    expect(html).toMatch(/\.soru\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(html).toMatch(/td,\s*th\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(html).toMatch(/\.soru table\s*\{[^}]*max-width:\s*100%/);
  });

  it("soru bölünmez, iki sütun, A4", () => {
    expect(html).toMatch(/\.soru\s*\{[^}]*break-inside:\s*avoid/);
    expect(html).toMatch(/column-count:\s*2/);
    expect(html).toMatch(/@page\s*\{[^}]*size:\s*A4/);
  });

  it("kapak alanları kaçışlanır", () => {
    const s = sinav();
    s.kapak.sinavAdi = "<img src=x onerror=alert(1)>";
    const h = kitapcikHtml(s, "<b>Ders</b>", kitapcik);
    expect(h).not.toContain("<img src=x");
    expect(h).toContain("&lt;b&gt;Ders&lt;/b&gt;");
  });
});

describe("cevapAnahtariHtml", () => {
  it("her kitapçık için ayrı tablo, doğru harflerle", () => {
    const a: Kitapcik = { harf: "A", ogeler: sira.map((soruSira) => ({ soruSira, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "A" })) };
    const d = belge(cevapAnahtariHtml(sinav(), "Anatomi", [a, kitapcik]));
    const tablolar = d.querySelectorAll(".anahtar");
    expect(tablolar).toHaveLength(2);
    expect(tablolar[0].textContent).toContain("Kitapçık A");
    expect(tablolar[1].textContent).toContain("Kitapçık B");
    expect(tablolar[1].querySelectorAll(".cevap")).toHaveLength(12);
    expect([...tablolar[1].querySelectorAll(".cevap")].every((c) => c.textContent === "E")).toBe(true);
  });
});

describe("guvenliDosyaAdi", () => {
  it("geçersiz karakterleri ayırıcıya çevirir", () => {
    expect(guvenliDosyaAdi('Anatomi / Ara: "Vize"?')).toBe("Anatomi - Ara - Vize");
  });
  it("Türkçe karakterleri korur", () => {
    expect(guvenliDosyaAdi("Fizyoloji Ödev")).toBe("Fizyoloji Ödev");
  });
  it("boş kalırsa varsayılan ad", () => {
    expect(guvenliDosyaAdi(" ?* ")).toBe("sinav");
  });
  it("uzun adda kısaltma eke dokunmaz, kitapçıklar ayrı adlar alır", () => {
    const uzun = "Anatomi ".repeat(20);
    const a = guvenliDosyaAdi(uzun, "Kitapçık A");
    const b = guvenliDosyaAdi(uzun, "Kitapçık B");
    expect(a).not.toBe(b);
    expect(a.endsWith(" Kitapçık A")).toBe(true);
    expect(a.length).toBeLessThanOrEqual(120);
  });
});
