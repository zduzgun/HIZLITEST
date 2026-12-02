import { describe, expect, it } from "vitest";
import {
  cevapAnahtariHarflerTxt,
  cevapAnahtariNormalTxt,
  kitapcikHarfAnahtariTxt,
} from "./cevap-anahtari-txt";
import type { Kitapcik, SinavGirdi } from "./tipler";

const kitapciklar: Kitapcik[] = [
  {
    harf: "A",
    ogeler: [
      { soruSira: 0, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "A" },
      { soruSira: 1, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "C" },
      { soruSira: 2, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "B" },
      { soruSira: 3, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "E" },
      { soruSira: 4, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "D" },
      { soruSira: 5, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "B" },
    ],
  },
  {
    harf: "B",
    ogeler: [
      { soruSira: 5, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "E" },
      { soruSira: 4, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "B" },
      { soruSira: 3, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "C" },
      { soruSira: 2, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "D" },
      { soruSira: 1, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "A" },
      { soruSira: 0, sikDizilimi: [0, 1, 2, 3, 4], dogruHarf: "D" },
    ],
  },
];

const girdi: SinavGirdi = {
  dersId: 1,
  ad: "1. Ara Sınav",
  tarih: "2026-12-15",
  sureDakika: 60,
  sikSayisi: 5,
  kapak: {
    ustSatirlar: ["T.C."],
    sinavAdi: "1. Ara Sınav",
    tarih: "15.12.2026",
    sureDakika: 60,
    yonergeler: [],
  },
  sorular: [],
  kitapciklar,
};

describe("cevap-anahtari-txt", () => {
  it("kitapcikHarfAnahtariTxt yalnız harfleri boşluksuz döndürür", () => {
    expect(kitapcikHarfAnahtariTxt(kitapciklar[0])).toBe("ACBEDB");
    expect(kitapcikHarfAnahtariTxt(kitapciklar[1])).toBe("EBCDAD");
  });

  it("cevapAnahtariHarflerTxt her kitapçığı ayrı satırda CRLF ile listeler", () => {
    expect(cevapAnahtariHarflerTxt(kitapciklar)).toBe("A: ACBEDB\r\nB: EBCDAD\r\n");
  });

  it("cevapAnahtariNormalTxt üst bilgileri, 5'erli numaralı satırları ve CRLF sonlarını içerir", () => {
    const metin = cevapAnahtariNormalTxt(girdi, "Tıbbi Biyoloji", kitapciklar);
    expect(metin).toContain("\r\n");
    expect(metin).not.toContain("\u2014");
    expect(metin).toContain("Tıbbi Biyoloji - 1. Ara Sınav");
    expect(metin).toContain("Tarih: 15.12.2026");
    expect(metin).toContain("Süre: 60 dakika");
    expect(metin).toContain("Soru Sayısı: 6");
    expect(metin).toContain("Kitapçık A");
    expect(metin).toContain("1. A  2. C  3. B  4. E  5. D\r\n6. B");
    expect(metin).toContain("Kitapçık B");
    expect(metin).toContain("1. E  2. B  3. C  4. D  5. A\r\n6. D");
  });
});
