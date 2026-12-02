// Havuzda toplu soru silme paneli: seçili soru sayısı, tümünü seç/kaldır ve onaylı silme düğmesi.
import { CopSimgesi } from "../../bilesenler/Simgeler";

type Ozellikler = {
  seciliSayi: number;
  gorunenSayi: number;
  hepsiSecili: boolean;
  siliniyor: boolean;
  onTumunuDegistir: () => void;
  onSil: () => void;
  onVazgec: () => void;
};

export default function TopluSilPaneli({
  seciliSayi,
  gorunenSayi,
  hepsiSecili,
  siliniyor,
  onTumunuDegistir,
  onSil,
  onVazgec,
}: Ozellikler) {
  return (
    <section className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4 text-sm shadow-2xs">
      <div className="flex items-center gap-2 font-semibold text-rose-950">
        <CopSimgesi className="h-4 w-4 text-rose-700" />
        <p>Toplu sil: silmek istediğiniz soruları aşağıdan seçin. Daha önce basılmış sınavlar etkilenmez.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-900 ring-1 ring-rose-200">
          {seciliSayi} soru seçili
        </span>
        <button
          type="button"
          disabled={gorunenSayi === 0 || siliniyor}
          onClick={onTumunuDegistir}
          className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-medium text-rose-800 transition hover:bg-rose-100/70 disabled:opacity-40"
        >
          {hepsiSecili ? "Seçimi kaldır" : "Tümünü seç"}
        </button>
        <button
          type="button"
          disabled={seciliSayi === 0 || siliniyor}
          onClick={onSil}
          className="rounded-lg bg-rose-700 px-3.5 py-1.5 font-medium text-white transition hover:bg-rose-800 disabled:opacity-40"
        >
          {siliniyor ? "Siliniyor..." : `Seçili ${seciliSayi} soruyu sil`}
        </button>
        <button
          type="button"
          disabled={siliniyor}
          onClick={onVazgec}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
        >
          Vazgeç
        </button>
      </div>
    </section>
  );
}
