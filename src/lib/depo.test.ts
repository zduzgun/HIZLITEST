import { afterEach, describe, expect, it } from "vitest";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { dersEkle, sinavGetir, soruKaydet, soruListele } from "./depo";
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
});
