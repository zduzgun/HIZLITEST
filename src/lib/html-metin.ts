// HTML içeriği üzerinde metin yardımcıları (saf, DOM gerektirmez).

/** Metni ve resmi/tablosu olmayan HTML boş sayılır. */
export function bosMu(html: string): boolean {
  if (/<(img|table)\b/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";
}

/** Etiketleri boşluğa çevirip boşlukları tekleştirir (arama için). */
export const duzMetin = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
