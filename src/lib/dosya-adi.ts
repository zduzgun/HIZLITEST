// Windows dosya adında kullanılamayan karakterleri " - " ayırıcısına çevirir; Türkçe harfler kalır.
const AZAMI = 120;

function temizle(metin: string): string {
  return metin
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/(?:\s*[\\/:*?"<>|]+\s*)+/g, " - ")
    .replace(/\s+/g, " ")
    .replace(/^(\s|-)+|(\s|-)+$/g, "")
    .trim();
}

/** `ek` (ör. "Kitapçık A") kısaltmadan etkilenmez; gerekirse yalnız `ad` kısaltılır. */
export function guvenliDosyaAdi(ad: string, ek = ""): string {
  const son = temizle(ek);
  const yer = son ? AZAMI - son.length - 1 : AZAMI;
  const govde = temizle(temizle(ad).slice(0, Math.max(yer, 1))) || "sinav";
  return son ? `${govde} ${son}` : govde;
}
