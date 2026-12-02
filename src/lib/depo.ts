// Tauri komut istemcisi. Komut adları src-tauri/src/komutlar.rs ile birebir aynıdır.
import { invoke } from "@tauri-apps/api/core";
import type { YedekDurumu } from "./yedek-hatirlat";
import type {
  Ders, KapakAlanlari, Konu, SinavGirdi, SinavKaydi, SinavOzet, Soru, SoruGirdi,
} from "./tipler";

async function cagir<T>(komut: string, yuk?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(komut, yuk);
  } catch (e) {
    throw e instanceof Error ? e : new Error(String(e));
  }
}

export const dersListele = () => cagir<Ders[]>("ders_listele");
export const dersEkle = (ad: string) => cagir<Ders>("ders_ekle", { ad });
export const konuListele = (dersId: number) => cagir<Konu[]>("konu_listele", { dersId });
export const konuEkle = (dersId: number, ad: string) => cagir<Konu>("konu_ekle", { dersId, ad });
export const dersYenidenAdlandir = (id: number, ad: string) => cagir<void>("ders_yeniden_adlandir", { id, ad });
export const konuYenidenAdlandir = (id: number, ad: string) => cagir<void>("konu_yeniden_adlandir", { id, ad });
export const soruListele = (dersId: number, sikSayisi?: 4 | 5) =>
  cagir<Soru[]>("soru_listele", { dersId, sikSayisi: sikSayisi ?? null });
export const soruKaydet = (girdi: SoruGirdi) => cagir<number>("soru_kaydet", { girdi });
export const soruSil = (id: number) => cagir<void>("soru_sil", { id });
export const sorulariTopluSil = (idler: number[]) => cagir<number>("soru_toplu_sil", { idler });
/** Sorular ve (indeksleriyle) grupları tek işlemde yazılır; bir grup kurulamazsa hiçbir soru yazılmaz. */
export type GrupTanimi = { ortakHtml: string; indeksler: number[] };
export const sorulariTopluKaydet = (girdiler: SoruGirdi[], gruplar: GrupTanimi[] = []) =>
  cagir<number[]>("soru_toplu_kaydet", { girdiler, gruplar });
export const grupOlustur = (dersId: number, ortakHtml: string, soruIdler: number[]) =>
  cagir<number>("grup_olustur", { dersId, ortakHtml, soruIdler });
export const grupCoz = (grupId: number) => cagir<void>("grup_coz", { grupId });
export const resimPngYap = (veri: Uint8Array) => cagir<string>("resim_png_yap", { veri: Array.from(veri) });
export const sinavKaydet = (girdi: SinavGirdi) => cagir<number>("sinav_kaydet", { girdi });
export const sinavListele = () => cagir<SinavOzet[]>("sinav_listele");
export const sinavGetir = (id: number) => cagir<SinavKaydi>("sinav_getir", { id });
export type YedekOzeti = { dersSayisi: number; soruSayisi: number; sinavSayisi: number; semaSurumu: number };
export const yedekAl = (hedef: string) => cagir<void>("yedek_al", { hedef });
export const yedekOzeti = (kaynak: string) => cagir<YedekOzeti>("yedek_ozeti", { kaynak });
/** Döndürdüğü yol, geri yüklemeden önce alınan güvenlik yedeğidir. */
export const geriYukle = (kaynak: string) => cagir<string>("geri_yukle", { kaynak });
export const yedekDurumu = () => cagir<YedekDurumu>("yedek_durumu");
/** Verilerin tutulduğu klasör (kurulumda %APPDATA%\HIZLITEST, taşınabilirde exe yanındaki HIZLITEST-veri). */
export const veriKlasoruYolu = () => cagir<string>("veri_klasoru_yolu");
export const htmlPdfYaz = (html: string, hedef: string) => cagir<void>("html_pdf_yaz", { html, hedef });
export const htmlPdfBaytlari = async (html: string): Promise<Uint8Array> =>
  new Uint8Array(await cagir<number[]>("html_pdf_baytlari", { html }));
export const dosyaYaz = (hedef: string, veri: Uint8Array) =>
  cagir<void>("dosya_yaz", { hedef, veri: Array.from(veri) });
export const ayarGetir = () => cagir<KapakAlanlari>("ayar_getir");
export const ayarKaydet = (kapak: KapakAlanlari) => cagir<void>("ayar_kaydet", { kapak });
