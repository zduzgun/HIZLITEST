// Windows dosya adında kullanılamayan karakterleri " - " ayırıcısına çevirir; Türkçe harfler kalır.
export function guvenliDosyaAdi(ad: string): string {
  const temiz = ad
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/(?:\s*[\\/:*?"<>|]+\s*)+/g, " - ")
    .replace(/\s+/g, " ")
    .replace(/^(\s|-)+|(\s|-)+$/g, "")
    .slice(0, 120)
    .trim();
  return temiz || "sinav";
}
