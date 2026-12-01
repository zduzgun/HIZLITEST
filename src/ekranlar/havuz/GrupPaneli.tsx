// Grup yapma formu: seçili soru sayısı ve ortak metin (vaka, şekil, tablo).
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
    <section className="space-y-2 rounded border border-teal-200 bg-teal-50/40 p-3 text-sm">
      <p className="font-medium">Grup yap: aşağıdan en az iki soru seçin ve ortak metni (vaka, şekil, tablo) yazın.</p>
      <ZenginMetin etiket="Ortak metin" deger={metin} onDegis={onMetin} />
      <div className="flex items-center gap-2">
        <span>{secimSayisi} soru seçili</span>
        <button type="button" disabled={secimSayisi < 2 || bosMu(metin)} onClick={onOlustur} className="rounded bg-teal-700 px-3 py-1 text-white disabled:opacity-40">Grubu oluştur</button>
        <button type="button" onClick={onVazgec} className="rounded border px-3 py-1">Vazgeç</button>
      </div>
    </section>
  );
}
