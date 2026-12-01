// Kayıtlı (ya da yeni kaydedilmiş) bir sınavın kitapçıklarını ve cevap anahtarını PDF olarak kaydettirir.
// Karıştırma burada yapılmaz: kitapçıklar sınav kaydındaki haliyle basılır.
import { cevapAnahtariHtml, kitapcikHtml } from "./kitapcik-html";
import { guvenliDosyaAdi } from "./dosya-adi";
import { pdfOlarakKaydet } from "./pdf";
import type { SinavGirdi } from "./tipler";

/** Kullanıcı bir kaydet diyaloğunu kapatırsa kalanlar sorulmaz ve "iptal" döner. */
export async function evrakPdfleriniKaydet(girdi: SinavGirdi, dersAd: string): Promise<"tamam" | "iptal"> {
  const temel = `${dersAd} ${girdi.kapak.sinavAdi}`;
  for (const k of girdi.kitapciklar) {
    const yol = await pdfOlarakKaydet(kitapcikHtml(girdi, dersAd, k), guvenliDosyaAdi(`${temel} Kitapçık ${k.harf}`));
    if (yol === null) return "iptal";
  }
  const yol = await pdfOlarakKaydet(cevapAnahtariHtml(girdi, dersAd, girdi.kitapciklar), guvenliDosyaAdi(`${temel} Cevap Anahtarı`));
  return yol === null ? "iptal" : "tamam";
}
