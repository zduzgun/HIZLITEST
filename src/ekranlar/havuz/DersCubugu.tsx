// Havuzun üst çubuğu: ders seçimi, dersin adını değiştirme, yeni ders ve yeni konu ekleme.
import { ArtiSimgesi, KalemSimgesi } from "../../bilesenler/Simgeler";
import type { Ders } from "../../lib/tipler";

type Ozellikler = {
  dersler: Ders[] | null;
  dersId: number | null;
  onDersSec: (id: number) => void;
  onDersAdiniDegistir: () => void;
  yeniDers: string;
  onYeniDers: (ad: string) => void;
  onDersEkle: () => void;
  yeniKonu: string;
  onYeniKonu: (ad: string) => void;
  onKonuEkle: () => void;
};

export default function DersCubugu(p: Ozellikler) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center gap-2.5">
        {p.dersler && p.dersler.length > 0 && (
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            Ders
            <select
              aria-label="Ders"
              value={p.dersId ?? ""}
              onChange={(e) => p.onDersSec(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              {p.dersler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
            </select>
          </label>
        )}
        {p.dersId !== null && (
          <button
            type="button"
            onClick={p.onDersAdiniDegistir}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <KalemSimgesi className="h-3.5 w-3.5" />
            <span>Dersin adını değiştir</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); p.onDersEkle(); }}>
          <input
            aria-label="Yeni ders adı"
            placeholder="Yeni ders"
            value={p.yeniDers}
            onChange={(e) => p.onYeniDers(e.target.value)}
            className="w-36 rounded-lg border border-slate-300 bg-slate-50/60 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!p.yeniDers.trim()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
          >
            <ArtiSimgesi className="h-3.5 w-3.5" />
            <span>Ders ekle</span>
          </button>
        </form>

        {p.dersId !== null && (
          <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); p.onKonuEkle(); }}>
            <input
              aria-label="Yeni konu adı"
              placeholder="Yeni konu"
              value={p.yeniKonu}
              onChange={(e) => p.onYeniKonu(e.target.value)}
              className="w-36 rounded-lg border border-slate-300 bg-slate-50/60 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!p.yeniKonu.trim()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <ArtiSimgesi className="h-3.5 w-3.5" />
              <span>Konu ekle</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
