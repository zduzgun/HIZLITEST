// Ekranlarda ortak kullanılan kullanıcı metinleri.

/** Yakalanan hatayı kullanıcıya gösterilecek metne çevirir (Tauri komutları hatayı düz metin olarak döndürür). */
export const hataMetni = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Sorunun son kullanıldığı sınavın sırası (1 = son sınav); hiç kullanılmadıysa etiket yok. */
export function kullanimEtiketi(sira: number | null): string | null {
  if (sira === null) return null;
  return sira === 1 ? "Son sınavda kullanıldı" : `${sira} sınav önce kullanıldı`;
}
