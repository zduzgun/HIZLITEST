// Kaydet diyaloğu açar, seçilen yola HTML'i PDF olarak yazdırır (Rust: html_pdf_yaz).
import { save } from "@tauri-apps/plugin-dialog";
import { htmlPdfYaz } from "./depo";

/** İptalde null, başarıda yazılan dosyanın yolu. */
export async function pdfOlarakKaydet(html: string, onerilenAd: string): Promise<string | null> {
  const hedef = await save({
    defaultPath: `${onerilenAd}.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!hedef) return null;
  await htmlPdfYaz(html, hedef);
  return hedef;
}
