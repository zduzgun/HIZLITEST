// Sınav hazırlama: sınav adı, tarih, süre ve kitapçık sayısı.
import { HARFLER } from "../../lib/kitapcik";

type Ozellikler = {
  sinavAdi: string;
  onSinavAdi: (ad: string) => void;
  tarih: string;
  onTarih: (iso: string) => void;
  sure: number;
  onSure: (dakika: number) => void;
  kitapcikSayisi: number;
  onKitapcikSayisi: (n: number) => void;
};

export default function KapakFormu(p: Ozellikler) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
      <legend className="px-1.5 text-sm font-semibold text-slate-900">Sınav ve kapak</legend>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-slate-600">Sınav adı</span>
        <input
          aria-label="Sınav adı"
          value={p.sinavAdi}
          onChange={(e) => p.onSinavAdi(e.target.value)}
          placeholder="Ör. 1. Ara Sınav"
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        />
      </label>
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600">Tarih</span>
        <input
          type="date"
          aria-label="Tarih"
          value={p.tarih}
          onChange={(e) => p.onTarih(e.target.value)}
          className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        />
      </label>
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600">Süre (dakika)</span>
        <input
          type="number"
          min={1}
          aria-label="Süre"
          value={p.sure}
          onChange={(e) => p.onSure(Number(e.target.value))}
          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        />
      </label>
      <label className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-600">Kitapçık sayısı</span>
        <select
          aria-label="Kitapçık sayısı"
          value={p.kitapcikSayisi}
          onChange={(e) => p.onKitapcikSayisi(Number(e.target.value))}
          className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
        >
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ({HARFLER.slice(0, n).join(", ")})</option>)}
        </select>
      </label>
    </fieldset>
  );
}
