// Grup yapma formu: seçili soru sayısı ve ortak metin (vaka, şekil, tablo).
import { GrupSimgesi } from "../../bilesenler/Simgeler";
import ZenginMetin from "../../bilesenler/ZenginMetin";
import { bosMu } from "../../lib/html-metin";

type Ozellikler = {
  secimSayisi: number;
  metin: string;
  onMetin: (html: string) => void;
  onOlustur: () => void;
  onVazgec: () => void;
};

export default function GrupPaneli({ secimSayisi, metin, onMetin, onOlustur, onVazgec }: Ozellikler) {
  return (
    <section className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4 text-sm shadow-2xs">
      <div className="flex items-center gap-2 font-semibold text-teal-950">
        <GrupSimgesi className="h-4 w-4 text-teal-700" />
        <p>Grup yap: aşağıdan en az iki soru seçin ve ortak metni (vaka, şekil, tablo) yazın.</p>
      </div>
      <ZenginMetin etiket="Ortak metin" deger={metin} onDegis={onMetin} />
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-900 ring-1 ring-teal-200">
          {secimSayisi} soru seçili
        </span>
        <button
          type="button"
          disabled={secimSayisi < 2 || bosMu(metin)}
          onClick={onOlustur}
          className="rounded-lg bg-teal-700 px-3.5 py-1.5 font-medium text-white transition hover:bg-teal-800 disabled:opacity-40"
        >
          Grubu oluştur
        </button>
        <button
          type="button"
          onClick={onVazgec}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Vazgeç
        </button>
      </div>
    </section>
  );
}
