import { afterEach, describe, expect, it } from "vitest";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { dersEkle, dosyaYaz, geriYukle, htmlPdfBaytlari, htmlPdfYaz, grupCoz, grupOlustur, resimPngYap, sinavGetir, soruKaydet, soruListele, sorulariTopluKaydet, sorulariTopluSil, veriKlasoruYolu, yedekAl, yedekDurumu, yedekOzeti } from "./depo";
import type { SoruGirdi } from "./tipler";

afterEach(() => clearMocks());

const girdi: SoruGirdi = {
  id: null,
  dersId: 1,
  konuId: null,
  kokHtml: "<p>Kök</p>",
  secenekler: [{ html: "a", dogru: true }],
  siklariKaristirma: true,
  grupId: null,
  grupSira: null,
};

describe("depo istemcisi", () => {
  it("soruKaydet doğru komutu ve yükü gönderir", async () => {
    const cagrilar: [string, unknown][] = [];
    mockIPC((komut, yuk) => {
      cagrilar.push([komut, yuk]);
      return 7;
    });
    await expect(soruKaydet(girdi)).resolves.toBe(7);
    expect(cagrilar).toEqual([["soru_kaydet", { girdi }]]);
  });

  it("soruListele şık sayısını iletir, verilmezse null", async () => {
    const yukler: unknown[] = [];
    mockIPC((_k, yuk) => {
      yukler.push(yuk);
      return [];
    });
    await soruListele(3, 4);
    await soruListele(3);
    expect(yukler).toEqual([{ dersId: 3, sikSayisi: 4 }, { dersId: 3, sikSayisi: null }]);
  });

  it("Rust hatası Türkçe iletisiyle Error olur", async () => {
    mockIPC(() => {
      throw "Her soruda tam olarak bir doğru şık olmalı.";
    });
    await expect(soruKaydet(girdi)).rejects.toThrowError("Her soruda tam olarak bir doğru şık olmalı.");
  });

  it("toplu kayıt, grup ve resim komutları", async () => {
    const cagrilar: [string, unknown][] = [];
    mockIPC((komut, yuk) => {
      cagrilar.push([komut, yuk]);
      return komut === "resim_png_yap" ? "data:image/png;base64,AA" : komut === "soru_toplu_kaydet" ? [1, 2] : 9;
    });
    await expect(sorulariTopluKaydet([girdi, girdi])).resolves.toEqual([1, 2]);
    await expect(grupOlustur(3, "<p>m</p>", [1, 2])).resolves.toBe(9);
    await grupCoz(9);
    await expect(resimPngYap(new Uint8Array([1, 2, 3]))).resolves.toBe("data:image/png;base64,AA");
    expect(cagrilar).toEqual([
      ["soru_toplu_kaydet", { girdiler: [girdi, girdi], gruplar: [] }],
      ["grup_olustur", { dersId: 3, ortakHtml: "<p>m</p>", soruIdler: [1, 2] }],
      ["grup_coz", { grupId: 9 }],
      ["resim_png_yap", { veri: [1, 2, 3] }],
    ]);
  });

  it("yedek komutları", async () => {
    const cagrilar: [string, unknown][] = [];
    mockIPC((komut, yuk) => {
      cagrilar.push([komut, yuk]);
      return null;
    });
    await yedekAl("C:\\y.hizlitest");
    await yedekOzeti("D:\\y.hizlitest");
    await geriYukle("D:\\y.hizlitest");
    await yedekDurumu();
    await veriKlasoruYolu();
    expect(cagrilar).toEqual([
      ["yedek_al", { hedef: "C:\\y.hizlitest" }],
      ["yedek_ozeti", { kaynak: "D:\\y.hizlitest" }],
      ["geri_yukle", { kaynak: "D:\\y.hizlitest" }],
      ["yedek_durumu", {}],
      ["veri_klasoru_yolu", {}],
    ]);
  });

  it("diğer komut adları", async () => {
    const komutlar: string[] = [];
    mockIPC((komut) => {
      komutlar.push(komut);
      return null;
    });
    await dersEkle("Anatomi");
    await sinavGetir(2);
    expect(komutlar).toEqual(["ders_ekle", "sinav_getir"]);
  });

  it("PDF yazdırma komutu ve hatası ortak istemciden geçer", async () => {
    const cagrilar: [string, unknown][] = [];
    mockIPC((komut, yuk) => {
      cagrilar.push([komut, yuk]);
      if (komut === "html_pdf_yaz") throw "yazıcı hatası";
      return null;
    });
    await expect(htmlPdfYaz("<p>x</p>", "C:\\a.pdf")).rejects.toThrow("yazıcı hatası");
    expect(cagrilar).toEqual([["html_pdf_yaz", { html: "<p>x</p>", hedef: "C:\\a.pdf" }]]);
  });

  it("htmlPdfBaytlari ve dosyaYaz komutları doğru yükle çağrılır", async () => {
    const cagrilar: [string, unknown][] = [];
    mockIPC((komut, yuk) => {
      cagrilar.push([komut, yuk]);
      if (komut === "html_pdf_baytlari") return [37, 80, 68, 70];
      return null;
    });
    const pdfBayt = await htmlPdfBaytlari("<p>deneme</p>");
    expect(pdfBayt).toEqual(new Uint8Array([37, 80, 68, 70]));
    await dosyaYaz("C:\\paket.zip", new Uint8Array([80, 75, 3, 4]));
    expect(cagrilar).toEqual([
      ["html_pdf_baytlari", { html: "<p>deneme</p>" }],
      ["dosya_yaz", { hedef: "C:\\paket.zip", veri: [80, 75, 3, 4] }],
    ]);
  });

  it("sorulariTopluSil komutu seçili kimliklerle çağrılır ve sayıyı döner", async () => {
    const cagrilar: [string, unknown][] = [];
    mockIPC((komut, yuk) => {
      cagrilar.push([komut, yuk]);
      return 2;
    });
    await expect(sorulariTopluSil([2, 5])).resolves.toBe(2);
    expect(cagrilar).toEqual([["soru_toplu_sil", { idler: [2, 5] }]]);
  });
});
