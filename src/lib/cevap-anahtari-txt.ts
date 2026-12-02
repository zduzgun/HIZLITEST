// Sınav cevap anahtarı TXT üreteçleri: kitapçık başına yalnız harfler, toplu harfler ve normal liste.
import type { Kitapcik, SinavGirdi } from "./tipler";

const SATIR_SONU = "\r\n";

/** Tek bir kitapçığın cevaplarını başka hiçbir yazı olmadan yalnız harf dizisi olarak döndürür (ör. "ACBED"). */
export function kitapcikHarfAnahtariTxt(kitapcik: Kitapcik): string {
  return kitapcik.ogeler.map((o) => o.dogruHarf).join("");
}

/** Tüm kitapçıkların kısa harf anahtarını satır satır döndürür (ör. "A: ACBED"). */
export function cevapAnahtariHarflerTxt(kitapciklar: Kitapcik[]): string {
  if (kitapciklar.length === 0) return "";
  return kitapciklar.map((k) => `${k.harf}: ${kitapcikHarfAnahtariTxt(k)}`).join(SATIR_SONU) + SATIR_SONU;
}

/** Okunaklı, numaralı ve kitapçık başlıklı normal cevap anahtarı metnini döndürür. */
export function cevapAnahtariNormalTxt(girdi: SinavGirdi, dersAd: string, kitapciklar: Kitapcik[]): string {
  const soruSayisi = kitapciklar[0]?.ogeler.length ?? girdi.sorular.length;
  const baslik = [
    `${dersAd} - ${girdi.kapak.sinavAdi}`,
    "CEVAP ANAHTARI",
    `Tarih: ${girdi.kapak.tarih}   Süre: ${girdi.kapak.sureDakika} dakika   Soru Sayısı: ${soruSayisi}`,
    "",
  ];

  const bolumler = kitapciklar.map((k) => {
    const satirlar: string[] = [`Kitapçık ${k.harf}`, "-".repeat(10 + k.harf.length)];
    for (let i = 0; i < k.ogeler.length; i += 5) {
      const dilim = k.ogeler.slice(i, i + 5);
      satirlar.push(dilim.map((o, j) => `${i + j + 1}. ${o.dogruHarf}`).join("  "));
    }
    return satirlar.join(SATIR_SONU);
  });

  return [...baslik, bolumler.join(SATIR_SONU + SATIR_SONU)].join(SATIR_SONU) + SATIR_SONU;
}
