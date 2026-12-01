// Açılışta yedek hatırlatması: havuzda soru varken son yedekten (ya da hiç yedek yoksa en eski sorudan)
// bu yana belirli gün geçtiyse hocaya yedek almasını hatırlat.

export type YedekDurumu = {
  /** SQLite datetime('now') biçiminde UTC: "YYYY-MM-DD HH:MM:SS"; hiç yedek yoksa null. */
  sonYedek: string | null;
  soruSayisi: number;
  /** En eski sorunun oluşturma zamanı (aynı biçim). */
  enEskiSoru: string | null;
};

const GUN_MS = 86_400_000;

/** Okunamazsa NaN döner. */
function utcZaman(metin: string): number {
  return Date.parse(`${metin.replace(" ", "T")}Z`);
}

export function yedekHatirlatmasiGerekir(d: YedekDurumu, simdi: Date, gun = 14): boolean {
  if (d.soruSayisi <= 0) return false;
  const dayanak = d.sonYedek ?? d.enEskiSoru;
  if (!dayanak) return false;
  const zaman = utcZaman(dayanak);
  if (Number.isNaN(zaman)) return true; // emin olamıyorsak hatırlat
  return simdi.getTime() - zaman >= gun * GUN_MS;
}
