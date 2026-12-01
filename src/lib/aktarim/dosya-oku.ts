// Dosya (.docx, .doc, .txt) ya da yapıştırılan içerik -> önizleme soruları.
// Ağ yok: Word dosyası tarayıcıda okunur, EMF/WMF resimler Rust'ta PNG'ye çevrilir.
import { docDosyasiniCoz, soruAyristir } from "./soru-parse";
import { soruAyristirHtml } from "./soru-parse-html";
import { onizSoruYap, type OnizSoru } from "./soru-aktarim-onizleme";
import { docxSoruNumaralariniKoru } from "./docx-soru-hazirlik";
import { validateDocxFile } from "./upload-security";

export type DosyaOkumaSonucu =
  | { ad: string; ok: true; sorular: OnizSoru[]; uyarilar: string[] }
  | { ad: string; ok: false; hata: string };

/** EMF/WMF baytlarını `data:image/png;base64,...` adresine çevirir. */
export type ResimCevirici = (veri: Uint8Array) => Promise<string>;

/** Çevrilemeyen resmin yerine konan işaret; ayrıştırıcı bunu "Görsel kayıp" engeline çevirir. */
const CEVRILEMEDI = "hizlitest:resim-cevrilemedi";

export function htmliOku(ad: string, html: string, wordNumaralariDogrulandi = false, ekUyarilar: string[] = []): DosyaOkumaSonucu {
  const sonuc = soruAyristirHtml(html, { wordNumaralariDogrulandi });
  return { ad, ok: true, sorular: sonuc.sorular.map((s) => onizSoruYap(s)), uyarilar: [...ekUyarilar, ...sonuc.genelUyarilar] };
}

export function metniOku(ad: string, metin: string): DosyaOkumaSonucu {
  const sonuc = soruAyristir(metin);
  return { ad, ok: true, sorular: sonuc.sorular.map((s) => onizSoruYap(s)), uyarilar: sonuc.genelUyarilar };
}

async function docxOku(ad: string, buffer: ArrayBuffer, resimCevir: ResimCevirici): Promise<DosyaOkumaSonucu> {
  const mammoth = await import("mammoth");
  const hazirlik = await docxSoruNumaralariniKoru(buffer);
  let cevrilemeyen = 0;
  const { value: html } = await mammoth.convertToHtml(
    { arrayBuffer: hazirlik.buffer },
    {
      styleMap: ["u => u"], // altı çizili varsayılan olarak atılır; korunsun
      convertImage: mammoth.images.imgElement(async (resim) => {
        const tur = (resim.contentType || "").toLowerCase();
        if (tur.includes("emf") || tur.includes("wmf")) {
          try {
            // read() baytları Node'a özgü Buffer.from ile sarar; WebView2'de Buffer yoktur.
            // readAsArrayBuffer her iki ortamda da çalışır (pratikte Uint8Array döner).
            const veri: unknown = await resim.readAsArrayBuffer();
            const baytlar = veri instanceof Uint8Array ? veri : new Uint8Array(veri as ArrayBuffer);
            return { src: await resimCevir(baytlar) };
          } catch {
            cevrilemeyen++;
            return { src: CEVRILEMEDI };
          }
        }
        return { src: `data:${resim.contentType};base64,${await resim.read("base64")}` };
      }),
    },
  );
  const ek = cevrilemeyen
    ? [`${cevrilemeyen} EMF/WMF resim PNG'ye çevrilemedi; ilgili sorular aktarılamaz. Resmi Word'de PNG olarak kaydedip tekrar deneyin.`]
    : [];
  return htmliOku(ad, html, hazirlik.numaraliParagraf > 0, ek);
}

export async function wordDosyasiniOku(dosya: File, resimCevir: ResimCevirici): Promise<DosyaOkumaSonucu> {
  const ad = dosya.name;
  const uzanti = ad.toLowerCase().split(".").pop();
  try {
    if (uzanti === "docx") {
      const dogrulama = await validateDocxFile(dosya);
      if (!dogrulama.ok) return { ad, ok: false, hata: dogrulama.error };
      return await docxOku(ad, await dosya.arrayBuffer(), resimCevir);
    }
    if (uzanti === "doc") {
      const cozum = await docDosyasiniCoz(dosya);
      if (!cozum.ok) return { ad, ok: false, hata: cozum.error };
      return cozum.tur === "docx" ? await docxOku(ad, cozum.buffer, resimCevir) : htmliOku(ad, cozum.html);
    }
    if (uzanti === "txt") return metniOku(ad, await dosya.text());
    return { ad, ok: false, hata: "Yalnız .docx, .doc ya da .txt dosyası okunabilir." };
  } catch (e) {
    const neden = e instanceof Error && e.message ? ` (${e.message})` : "";
    return { ad, ok: false, hata: `Dosya okunamadı${neden}. Dosyanın bozuk olmadığını ve Word'de açıldığını kontrol edin.` };
  }
}
