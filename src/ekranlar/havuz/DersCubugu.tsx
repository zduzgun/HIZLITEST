// Havuzun üst çubuğu: ders seçimi, dersin adını değiştirme, yeni ders ve yeni konu ekleme.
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
    <div className="flex flex-wrap items-end gap-3">
      {p.dersler && p.dersler.length > 0 && (
        <label className="text-sm">
          Ders
          <select aria-label="Ders" value={p.dersId ?? ""} onChange={(e) => p.onDersSec(Number(e.target.value))} className="ml-2 rounded border px-2 py-1">
            {p.dersler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
          </select>
        </label>
      )}
      {p.dersId !== null && (
        <button type="button" onClick={p.onDersAdiniDegistir} className="rounded border px-2 py-1 text-sm">
          Dersin adını değiştir
        </button>
      )}
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); p.onDersEkle(); }}>
        <input aria-label="Yeni ders adı" placeholder="Yeni ders" value={p.yeniDers} onChange={(e) => p.onYeniDers(e.target.value)} className="rounded border px-2 py-1 text-sm" />
        <button type="submit" disabled={!p.yeniDers.trim()} className="rounded border px-2 py-1 text-sm disabled:opacity-40">Ders ekle</button>
      </form>
      {p.dersId !== null && (
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); p.onKonuEkle(); }}>
          <input aria-label="Yeni konu adı" placeholder="Yeni konu" value={p.yeniKonu} onChange={(e) => p.onYeniKonu(e.target.value)} className="rounded border px-2 py-1 text-sm" />
          <button type="submit" disabled={!p.yeniKonu.trim()} className="rounded border px-2 py-1 text-sm disabled:opacity-40">Konu ekle</button>
        </form>
      )}
    </div>
  );
}
