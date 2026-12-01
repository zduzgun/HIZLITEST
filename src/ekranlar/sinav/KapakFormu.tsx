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
    <fieldset className="space-y-2 rounded border p-3">
      <legend className="px-1 font-semibold">Sınav ve kapak</legend>
      <label className="block">
        Sınav adı
        <input aria-label="Sınav adı" value={p.sinavAdi} onChange={(e) => p.onSinavAdi(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
      </label>
      <label className="block">
        Tarih
        <input type="date" aria-label="Tarih" value={p.tarih} onChange={(e) => p.onTarih(e.target.value)} className="ml-2 rounded border px-2 py-1" />
      </label>
      <label className="block">
        Süre (dakika)
        <input type="number" min={1} aria-label="Süre" value={p.sure} onChange={(e) => p.onSure(Number(e.target.value))} className="ml-2 w-20 rounded border px-2 py-1" />
      </label>
      <label className="block">
        Kitapçık sayısı
        <select aria-label="Kitapçık sayısı" value={p.kitapcikSayisi} onChange={(e) => p.onKitapcikSayisi(Number(e.target.value))} className="ml-2 rounded border px-2 py-1">
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ({HARFLER.slice(0, n).join(", ")})</option>)}
        </select>
      </label>
    </fieldset>
  );
}
