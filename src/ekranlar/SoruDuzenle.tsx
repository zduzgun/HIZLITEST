// Tek soru ekleme / düzenleme formu.
import { useState } from "react";
import ZenginMetin from "../bilesenler/ZenginMetin";
import { soruKaydet } from "../lib/depo";
import { HARFLER } from "../lib/kitapcik";
import { disResimVar } from "../lib/yapistirma";
import type { Konu, Soru } from "../lib/tipler";
import { hataMetni } from "../lib/metinler";

type Ozellikler = {
  dersId: number;
  konular: Konu[];
  soru: Soru | null;
  onKaydedildi: (id: number) => void;
  onIptal: () => void;
};

/** Metni ve resmi/tablosu olmayan HTML boş sayılır. */
export function bosMu(html: string): boolean {
  if (/<(img|table)\b/i.test(html)) return false;
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";
}

export default function SoruDuzenle({ dersId, konular, soru, onKaydedildi, onIptal }: Ozellikler) {
  const [kok, setKok] = useState(soru?.kokHtml ?? "");
  const [siklar, setSiklar] = useState<string[]>(soru?.secenekler.map((s) => s.html) ?? ["", "", "", "", ""]);
  const [dogru, setDogru] = useState<number | null>(soru ? soru.secenekler.findIndex((s) => s.dogru) : null);
  const [konuId, setKonuId] = useState<number | null>(soru?.konuId ?? null);
  const [sabit, setSabit] = useState(soru ? !soru.siklariKaristirma : false);
  const [hata, setHata] = useState<string | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const sikSayisi = siklar.length;
  const eksik = [kok, ...siklar].some(disResimVar)
    ? "Resim alınamadı: Word'den metinle birlikte gelen resimler gömülü değil. Resmi tek başına kopyalayıp yapıştırın ya da dosyadan ekleyin."
    : bosMu(kok)
      ? "Soru kökünü yazın."
      : dogru === null || dogru >= sikSayisi
        ? "Doğru şıkkı işaretleyin."
        : null;

  function sikSayisiDegis(n: number) {
    setSiklar((onceki) => (n < onceki.length ? onceki.slice(0, n) : [...onceki, ...Array(n - onceki.length).fill("")]));
    if (dogru !== null && dogru >= n) setDogru(null);
  }

  async function kaydet() {
    if (eksik || dogru === null) return;
    setKaydediliyor(true);
    setHata(null);
    try {
      const id = await soruKaydet({
        id: soru?.id ?? null,
        dersId,
        konuId,
        kokHtml: kok,
        secenekler: siklar.map((html, i) => ({ html, dogru: i === dogru })),
        siklariKaristirma: !sabit,
        grupId: soru?.grupId ?? null,
        grupSira: soru?.grupSira ?? null,
      });
      onKaydedildi(id);
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setKaydediliyor(false);
    }
  }

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          Şık sayısı
          <select aria-label="Şık sayısı" value={sikSayisi} onChange={(e) => sikSayisiDegis(Number(e.target.value))} className="rounded border px-2 py-1">
            <option value="5">5</option>
            <option value="4">4</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          Konu
          <select aria-label="Konu" value={konuId ?? ""} onChange={(e) => setKonuId(e.target.value ? Number(e.target.value) : null)} className="rounded border px-2 py-1">
            <option value="">(konusuz)</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={sabit} onChange={(e) => setSabit(e.target.checked)} aria-label="Şıkların yeri sabit kalsın" />
          Şıkların yeri sabit kalsın
        </label>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">Soru kökü</p>
        <ZenginMetin etiket="Soru kökü" deger={kok} onDegis={setKok} />
      </div>

      <div className="space-y-2">
        {siklar.map((html, i) => (
          <div key={i} className="flex items-start gap-2">
            <label className="mt-2 flex items-center gap-1 text-sm font-semibold">
              <input type="radio" name="dogru" checked={dogru === i} onChange={() => setDogru(i)} aria-label={`${HARFLER[i]} doğru`} />
              {HARFLER[i]})
            </label>
            <div className="flex-1">
              <ZenginMetin kucuk etiket={`Şık ${HARFLER[i]}`} deger={html} onDegis={(h) => setSiklar((s) => s.map((x, j) => (j === i ? h : x)))} />
            </div>
          </div>
        ))}
      </div>

      {eksik && <p className="text-sm text-amber-700">{eksik}</p>}
      {hata && <p role="alert" className="text-sm text-red-700">{hata}</p>}

      <div className="flex gap-2">
        <button type="submit" disabled={!!eksik || kaydediliyor} className="rounded bg-teal-700 px-4 py-1.5 text-white disabled:opacity-40">
          Kaydet
        </button>
        <button type="button" onClick={onIptal} className="rounded border px-4 py-1.5">Vazgeç</button>
      </div>
    </form>
  );
}
