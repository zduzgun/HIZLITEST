// Sınav çıktısı: tüm PDF ve Word kitapçıklar ile TXT cevap anahtarlarını tek ZIP paketinde toplar.
// Karıştırma burada yapılmaz: kitapçıklar sınav kaydındaki haliyle basılır.
import { save } from "@tauri-apps/plugin-dialog";
import JSZip from "jszip";
import {
  cevapAnahtariHarflerTxt,
  cevapAnahtariNormalTxt,
  kitapcikHarfAnahtariTxt,
} from "./cevap-anahtari-txt";
import { dosyaYaz, htmlPdfBaytlari } from "./depo";
import { guvenliDosyaAdi } from "./dosya-adi";
import { kitapcikDocx } from "./kitapcik-docx";
import { kitapcikHtml } from "./kitapcik-html";
import type { SinavGirdi } from "./tipler";

export type PdfBaytUreteci = (html: string) => Promise<Uint8Array>;

/** PDF kitapçıklar, Word (.docx) kitapçıklar ve TXT cevap anahtarlarını tek ZIP arşivinde derler. */
export async function sinavPaketiZipOlustur(
  girdi: SinavGirdi,
  dersAd: string,
  pdfUret: PdfBaytUreteci = htmlPdfBaytlari,
): Promise<Uint8Array> {
  const temel = `${dersAd} ${girdi.kapak.sinavAdi}`;
  const zip = new JSZip();

  for (const k of girdi.kitapciklar) {
    const dosyaTemeli = guvenliDosyaAdi(temel, `Kitapçık ${k.harf}`);
    const html = kitapcikHtml(girdi, dersAd, k);
    const [pdfBayt, docxBayt] = await Promise.all([pdfUret(html), kitapcikDocx(girdi, dersAd, k)]);
    zip.file(`PDF/${dosyaTemeli}.pdf`, pdfBayt);
    zip.file(`Word/${dosyaTemeli}.docx`, docxBayt);
    zip.file(`Cevap Anahtarı/Kitapçık ${k.harf} - Sadece Harfler.txt`, kitapcikHarfAnahtariTxt(k));
  }

  zip.file("Cevap Anahtarı/Cevap Anahtarı.txt", cevapAnahtariNormalTxt(girdi, dersAd, girdi.kitapciklar));
  zip.file("Cevap Anahtarı/Cevap Anahtarı (Sadece Harfler).txt", cevapAnahtariHarflerTxt(girdi.kitapciklar));

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

/** Tek kaydet diyaloğuyla tüm sınav paketini ZIP olarak diske yazar; iptalde "iptal" döner. */
export async function evrakPaketiKaydet(girdi: SinavGirdi, dersAd: string): Promise<"tamam" | "iptal"> {
  const temel = `${dersAd} ${girdi.kapak.sinavAdi}`;
  const hedef = await save({
    defaultPath: `${guvenliDosyaAdi(temel)}.zip`,
    filters: [{ name: "ZIP arşivi", extensions: ["zip"] }],
  });
  if (!hedef) return "iptal";
  const zipBayt = await sinavPaketiZipOlustur(girdi, dersAd);
  await dosyaYaz(hedef, zipBayt);
  return "tamam";
}
