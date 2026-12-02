// Sınav hazırlama: seçilen konudan, son N sınavda kullanılanlar hariç rastgele soru seçimi.
import type { Konu } from "../../lib/tipler";

type Ozellikler = {
  konular: Konu[];
  konuId: number | null;
  onKonu: (id: number | null) => void;
  adet: number;
  onAdet: (n: number) => void;
  haricSonN: number;
  onHaricSonN: (n: number) => void;
  onDoldur: () => void;
};

export default function RastgeleDoldurFormu(p: Ozellikler) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
      <legend className="px-1.5 text-sm font-semibold text-slate-900">Rastgele doldur</legend>
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600">Konu</span>
        <select
          aria-label="Rastgele konu"
          value={p.konuId ?? ""}
          onChange={(e) => p.onKonu(e.target.value ? Number(e.target.value) : null)}
          className="w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        >
          <option value="">Tüm konular</option>
          {p.konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
        </select>
      </label>
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600">Soru sayısı</span>
        <input
          type="number"
          min={0}
          aria-label="Rastgele soru sayısı"
          value={p.adet}
          onChange={(e) => p.onAdet(Number(e.target.value))}
          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        />
      </label>
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600">Son kaç sınavda kullanılanlar hariç</span>
        <input
          type="number"
          min={0}
          aria-label="Son kaç sınavda kullanılanlar hariç"
          value={p.haricSonN}
          onChange={(e) => p.onHaricSonN(Number(e.target.value))}
          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        />
      </label>
      <button
        type="button"
        onClick={p.onDoldur}
        className="w-full rounded-lg border border-teal-700 bg-teal-50 px-3 py-1.5 text-sm font-medium text-teal-800 transition hover:bg-teal-100"
      >
        Rastgele doldur
      </button>
    </fieldset>
  );
}
