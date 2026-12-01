// Kaydet diyaloğu açar, seçilen yola HTML'i PDF olarak yazdırır (Rust: html_pdf_yaz).
import { invoke } from "@tauri-apps/api/core";
import { save } from "@tauri-apps/plugin-dialog";

/** İptalde null, başarıda yazılan dosyanın yolu. */
export async function pdfOlarakKaydet(html: string, onerilenAd: string): Promise<string | null> {
  const hedef = await save({
    defaultPath: `${onerilenAd}.pdf`,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!hedef) return null;
  try {
    await invoke("html_pdf_yaz", { html, hedef });
  } catch (e) {
    throw e instanceof Error ? e : new Error(String(e));
  }
  return hedef;
}
