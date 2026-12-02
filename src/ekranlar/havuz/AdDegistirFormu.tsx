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
    <form
      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-sm shadow-2xs"
      onSubmit={(e) => {
        e.preventDefault();
        onKaydet();
      }}
    >
      <span className="font-medium text-amber-950">{kayit.tur === "ders" ? "Dersin" : "Konunun"} yeni adı:</span>
      <input
        aria-label="Yeni ad"
        value={kayit.ad}
        onChange={(e) => onAd(e.target.value)}
        className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
      />
      <button
        type="submit"
        disabled={!kayit.ad.trim()}
        className="rounded-lg bg-teal-700 px-3.5 py-1.5 font-medium text-white transition hover:bg-teal-800 disabled:opacity-40"
      >
        Adı kaydet
      </button>
      <button
        type="button"
        onClick={onVazgec}
        className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50"
      >
        Vazgeç
      </button>
      <span className="text-xs text-slate-600">Daha önce kaydedilmiş sınavlar eski adla basılmaya devam eder.</span>
    </form>
  );
}
