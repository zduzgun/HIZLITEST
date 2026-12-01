// Dersin ya da konunun adını değiştirme formu.
export type AdDegisen = { tur: "ders" | "konu"; id: number; ad: string };

type Ozellikler = {
  kayit: AdDegisen;
  onAd: (ad: string) => void;
  onKaydet: () => void;
  onVazgec: () => void;
};

export default function AdDegistirFormu({ kayit, onAd, onKaydet, onVazgec }: Ozellikler) {
  return (
    <form className="flex flex-wrap items-center gap-2 rounded border border-amber-200 bg-amber-50 p-2 text-sm" onSubmit={(e) => { e.preventDefault(); onKaydet(); }}>
      <span>{kayit.tur === "ders" ? "Dersin" : "Konunun"} yeni adı:</span>
      <input aria-label="Yeni ad" value={kayit.ad} onChange={(e) => onAd(e.target.value)} className="rounded border px-2 py-1" />
      <button type="submit" disabled={!kayit.ad.trim()} className="rounded bg-teal-700 px-3 py-1 text-white disabled:opacity-40">Adı kaydet</button>
      <button type="button" onClick={onVazgec} className="rounded border px-3 py-1">Vazgeç</button>
      <span className="text-slate-500">Daha önce kaydedilmiş sınavlar eski adla basılmaya devam eder.</span>
    </form>
  );
}
