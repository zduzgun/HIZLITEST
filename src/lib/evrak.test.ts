import JSZip from "jszip";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SinavGirdi } from "./tipler";

const diyalog = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => diyalog);

const depo = vi.hoisted(() => ({
  htmlPdfBaytlari: vi.fn(),
  dosyaYaz: vi.fn(),
}));
vi.mock("./depo", () => depo);

import { evrakPaketiKaydet, sinavPaketiZipOlustur } from "./evrak";

afterEach(() => {
  diyalog.save.mockReset();
  depo.htmlPdfBaytlari.mockReset();
  depo.dosyaYaz.mockReset();
});

const girdi: SinavGirdi = {
  dersId: 1,
  ad: "Ara Sınav",
  tarih: "2026-12-15",
  sureDakika: 60,
  sikSayisi: 5,
  kapak: {
    ustSatirlar: ["T.C.", "ÖRNEK ÜNİVERSİTESİ"],
    sinavAdi: "Ara Sınav",
    tarih: "15.12.2026",
    sureDakika: 60,
    yonergeler: ["Her sorunun {N} seçeneği vardır."],
  },
  sorular: [
    {
      kaynakSoruId: 1,
      kokHtml: "<p>Soru 1</p>",
      secenekler: ["a", "b", "c", "d", "e"].map((x, i) => ({ html: `<p>${x}</p>`, dogru: i === 0 })),
      siklariKaristirma: true,
      grupAnahtari: null,
      grupSira: null,
      grupOrtakHtml: null,
    },
    {
      kaynakSoruId: 2,
      kokHtml: "<p>Soru 2</p>",
      secenekler: ["f", "g", "h", "i", "j"].map((x, i) => ({ html: `<p>${x}</p>`, dogru: i === 2 })),
      siklariKaristirma: true,
      grupAnahtari: null,
      grupSira: null,
      grupOrtakHtml: null,
    },
  ],
  kitapciklar: [
    {
      harf: "A",
      ogeler: [
        { soruSira: 0, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "A" },
        { soruSira: 1, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "C" },
      ],
    },
    {
      harf: "B",
      ogeler: [
        { soruSira: 1, sikDizilimi: [4, 3, 2, 1, 0], dogruHarf: "C" },
        { soruSira: 0, sikDizilimi: [4, 3, 2, 1, 0], dogruHarf: "E" },
      ],
    },
  ],
};

describe("sinavPaketiZipOlustur", () => {
  it("PDF kitapçıklar, Word kitapçıklar ve TXT cevap anahtarlarını tek ZIP'te birleştirir; cevap anahtarı PDF içermez", async () => {
    const pdfHtml = new Map<string, string>();
    const baytlar = await sinavPaketiZipOlustur(girdi, "Tıbbi Biyoloji", async (html) => {
      const harf = html.includes("KİTAPÇIK TÜRÜ: B") ? "B" : "A";
      pdfHtml.set(harf, html);
      return new TextEncoder().encode(`%PDF-${harf}`);
    });

    const zip = await JSZip.loadAsync(baytlar);
    const dosyalar = Object.keys(zip.files).filter((ad) => !zip.files[ad].dir).sort();
    expect(dosyalar).toEqual([
      "Cevap Anahtarı/Cevap Anahtarı (Sadece Harfler).txt",
      "Cevap Anahtarı/Cevap Anahtarı.txt",
      "Cevap Anahtarı/Kitapçık A - Sadece Harfler.txt",
      "Cevap Anahtarı/Kitapçık B - Sadece Harfler.txt",
      "PDF/Tıbbi Biyoloji Ara Sınav Kitapçık A.pdf",
      "PDF/Tıbbi Biyoloji Ara Sınav Kitapçık B.pdf",
      "Word/Tıbbi Biyoloji Ara Sınav Kitapçık A.docx",
      "Word/Tıbbi Biyoloji Ara Sınav Kitapçık B.docx",
    ]);

    expect(dosyalar.some((d) => /Cevap Anahtarı.*\.pdf$/i.test(d))).toBe(false);
    expect(pdfHtml.get("A")).toContain("KİTAPÇIK TÜRÜ: A");
    expect(pdfHtml.get("B")).toContain("KİTAPÇIK TÜRÜ: B");

    const pdfA = await zip.file("PDF/Tıbbi Biyoloji Ara Sınav Kitapçık A.pdf")!.async("string");
    expect(pdfA).toBe("%PDF-A");

    const docxA = await zip.file("Word/Tıbbi Biyoloji Ara Sınav Kitapçık A.docx")!.async("uint8array");
    expect(docxA.slice(0, 4)).toEqual(new Uint8Array([0x50, 0x4b, 0x03, 0x04]));

    expect(await zip.file("Cevap Anahtarı/Kitapçık A - Sadece Harfler.txt")!.async("string")).toBe("AC");
    expect(await zip.file("Cevap Anahtarı/Kitapçık B - Sadece Harfler.txt")!.async("string")).toBe("CE");
    expect(await zip.file("Cevap Anahtarı/Cevap Anahtarı (Sadece Harfler).txt")!.async("string")).toBe(
      "A: AC\r\nB: CE\r\n",
    );
    const normal = await zip.file("Cevap Anahtarı/Cevap Anahtarı.txt")!.async("string");
    expect(normal).toContain("1. A  2. C");
    expect(normal).toContain("1. C  2. E");
  });
});

describe("evrakPaketiKaydet", () => {
  it("iptal edilirse PDF üretmez ve dosya yazmaz", async () => {
    diyalog.save.mockResolvedValue(null);
    await expect(evrakPaketiKaydet(girdi, "Tıbbi Biyoloji")).resolves.toBe("iptal");
    expect(depo.htmlPdfBaytlari).not.toHaveBeenCalled();
    expect(depo.dosyaYaz).not.toHaveBeenCalled();
  });

  it("tek kaydet diyaloğu açar, kitapçık PDF'lerini üretir ve ZIP'i yazar", async () => {
    diyalog.save.mockResolvedValue("C:\\Sinavlar\\paket.zip");
    depo.htmlPdfBaytlari.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    depo.dosyaYaz.mockResolvedValue(undefined);

    await expect(evrakPaketiKaydet(girdi, "Tıbbi Biyoloji")).resolves.toBe("tamam");
    expect(diyalog.save).toHaveBeenCalledTimes(1);
    expect(diyalog.save).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultPath: "Tıbbi Biyoloji Ara Sınav.zip",
        filters: [{ name: "ZIP arşivi", extensions: ["zip"] }],
      }),
    );
    expect(depo.htmlPdfBaytlari).toHaveBeenCalledTimes(2);
    expect(depo.dosyaYaz).toHaveBeenCalledTimes(1);
    expect(depo.dosyaYaz).toHaveBeenCalledWith("C:\\Sinavlar\\paket.zip", expect.any(Uint8Array));
  });
});
