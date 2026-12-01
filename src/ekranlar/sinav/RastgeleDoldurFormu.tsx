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
    <fieldset className="space-y-2 rounded border p-3">
      <legend className="px-1 font-semibold">Rastgele doldur</legend>
      <label className="block">
        Konu
        <select aria-label="Rastgele konu" value={p.konuId ?? ""} onChange={(e) => p.onKonu(e.target.value ? Number(e.target.value) : null)} className="ml-2 rounded border px-2 py-1">
          <option value="">Tüm konular</option>
          {p.konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
        </select>
      </label>
      <label className="block">
        Soru sayısı
        <input type="number" min={0} aria-label="Rastgele soru sayısı" value={p.adet} onChange={(e) => p.onAdet(Number(e.target.value))} className="ml-2 w-20 rounded border px-2 py-1" />
      </label>
      <label className="block">
        Son kaç sınavda kullanılanlar hariç
        <input type="number" min={0} aria-label="Son kaç sınavda kullanılanlar hariç" value={p.haricSonN} onChange={(e) => p.onHaricSonN(Number(e.target.value))} className="ml-2 w-16 rounded border px-2 py-1" />
      </label>
      <button type="button" onClick={p.onDoldur} className="rounded border px-3 py-1">Rastgele doldur</button>
    </fieldset>
  );
}
