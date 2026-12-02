// Tek soru ekleme / düzenleme formu.
import { useState } from "react";
import { HataSimgesi, UyariSimgesi } from "../bilesenler/Simgeler";
import ZenginMetin from "../bilesenler/ZenginMetin";
import { soruKaydet } from "../lib/depo";
import { bosMu } from "../lib/html-metin";
import { HARFLER } from "../lib/kitapcik";
import { hataMetni } from "../lib/metinler";
import type { Konu, Soru } from "../lib/tipler";
import { disResimVar } from "../lib/yapistirma";

type Ozellikler = {
  dersId: number;
  konular: Konu[];
  soru: Soru | null;
  onKaydedildi: (id: number) => void;
  onIptal: () => void;
};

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
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm">
        <label className="flex items-center gap-2 font-medium text-slate-700">
          Şık sayısı
          <select
            aria-label="Şık sayısı"
            value={sikSayisi}
            onChange={(e) => sikSayisiDegis(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            <option value="5">5</option>
            <option value="4">4</option>
          </select>
        </label>
        <label className="flex items-center gap-2 font-medium text-slate-700">
          Konu
          <select
            aria-label="Konu"
            value={konuId ?? ""}
            onChange={(e) => setKonuId(e.target.value ? Number(e.target.value) : null)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            <option value="">(konusuz)</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-slate-700">
          <input
            type="checkbox"
            checked={sabit}
            onChange={(e) => setSabit(e.target.checked)}
            aria-label="Şıkların yeri sabit kalsın"
            className="accent-teal-700"
          />
          Şıkların yeri sabit kalsın
        </label>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-slate-800">Soru kökü</p>
        <ZenginMetin etiket="Soru kökü" deger={kok} onDegis={setKok} />
      </div>

      <div className="space-y-2.5">
        <p className="text-sm font-semibold text-slate-800">Seçenekler (doğru şıkkı işaretleyin)</p>
        {siklar.map((html, i) => {
          const dogruMu = dogru === i;
          return (
            <div
              key={i}
              className={`flex items-start gap-3 rounded-xl border p-2.5 transition ${
                dogruMu ? "border-emerald-300 bg-emerald-50/50" : "border-slate-200 bg-slate-50/40"
              }`}
            >
              <label className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <input
                  type="radio"
                  name="dogru"
                  checked={dogruMu}
                  onChange={() => setDogru(i)}
                  aria-label={`${HARFLER[i]} doğru`}
                  className="accent-emerald-700"
                />
                {HARFLER[i]})
              </label>
              <div className="flex-1">
                <ZenginMetin
                  kucuk
                  etiket={`Şık ${HARFLER[i]}`}
                  deger={html}
                  onDegis={(h) => setSiklar((s) => s.map((x, j) => (j === i ? h : x)))}
                />
              </div>
            </div>
          );
        })}
      </div>

      {eksik && (
        <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <UyariSimgesi className="h-4 w-4 shrink-0" />
          <span>{eksik}</span>
        </p>
      )}
      {hata && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          <HataSimgesi className="h-4 w-4 shrink-0" />
          <span>{hata}</span>
        </p>
      )}

      <div className="flex items-center gap-2.5 border-t border-slate-100 pt-3">
        <button
          type="submit"
          disabled={!!eksik || kaydediliyor}
          className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-40"
        >
          Kaydet
        </button>
        <button
          type="button"
          onClick={onIptal}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Vazgeç
        </button>
      </div>
    </form>
  );
}
