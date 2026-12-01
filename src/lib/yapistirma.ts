// Zengin metin kutusuna yapıştırma kuralları.

/**
 * Panoda yalnız resim varken resmi döndürür. Excel ve Word tablo kopyalarken panoya HTML'in yanında
 * bir resim de koyar; o durumda resim değil HTML (tablo/metin) yapıştırılmalıdır.
 */
export function yapistirilacakResim(veri: { files: File[]; types: readonly string[] }): File | null {
  if (veri.types.includes("text/html")) return null;
  return veri.files.find((f) => f.type.startsWith("image/")) ?? null;
}

/** HTML'de gömülü olmayan (file:, http:, kaynaksız) bir resim var mı? Böyle resimler basılamaz. */
export function disResimVar(html: string): boolean {
  const resimler = html.match(/<img\b[^>]*>/gi) ?? [];
  return resimler.some((img) => !/\ssrc\s*=\s*["']?data:image\//i.test(img));
}
