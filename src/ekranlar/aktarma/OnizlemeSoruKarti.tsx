// Aktarma önizlemesindeki tek soru kartı: aktar kutusu, şık sabitliği, kök, doğru şık seçimi ve engeller.
import { HataSimgesi, UyariSimgesi } from "../../bilesenler/Simgeler";
import { aktarilabilirSoru, type OnizSoru } from "../../lib/aktarim/soru-aktarim-onizleme";
import { guvenliHtml, kacisla } from "../../lib/guvenli-html";
import { HARFLER } from "../../lib/kitapcik";

type Ozellikler = {
  soru: OnizSoru;
  secili: boolean;
  /** Doğru şık radyo düğmelerinin grup adı (ör. "dogru-0-1"). */
  radyoGrupAdi: string;
  onSeciliDegis: (secili: boolean) => void;
  onSikSabitDegis: (sabit: boolean) => void;
  onDogruSec: (secenekIndex: number) => void;
};

export default function OnizlemeSoruKarti(p: Ozellikler) {
  const s = p.soru;
  const aktarilabilir = aktarilabilirSoru(s);
  const durumRozeti = !aktarilabilir
    ? { metin: "Aktarılamaz", sinif: "bg-rose-100 text-rose-800" }
    : s.uyari
      ? { metin: "Kontrol edin", sinif: "bg-amber-100 text-amber-800" }
      : { metin: "Hazır", sinif: "bg-emerald-100 text-emerald-800" };

  return (
    <article
      className={`rounded-xl border border-l-4 p-4 text-sm transition ${
        !aktarilabilir
          ? "border-rose-200 border-l-rose-500 bg-rose-50/40"
          : s.uyari
            ? "border-slate-200 border-l-amber-400 bg-white"
            : "border-slate-200 border-l-teal-600 bg-white"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 font-semibold text-slate-900">
            <input
              type="checkbox"
              aria-label={`Aktar: soru ${s.no}`}
              disabled={!aktarilabilir}
              checked={p.secili && aktarilabilir}
              onChange={(e) => p.onSeciliDegis(e.target.checked)}
              className="accent-teal-700"
            />
            Soru {s.no}
          </label>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${durumRozeti.sinif}`}>
            {durumRozeti.metin}
          </span>
        </div>

        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            aria-label={`Şıkların yeri sabit: soru ${s.no}`}
            checked={s.siklariSabit}
            onChange={(e) => p.onSikSabitDegis(e.target.checked)}
            className="accent-teal-700"
          />
          Şıkların yeri sabit kalsın (kitapçıklarda karıştırılmaz)
        </label>
      </div>

      {/* Ortak metin grup kutusunda gösterildiği için kökte yalnız sorunun kendisi görünür. */}
      <div
        className="prose-soru mb-3"
        dangerouslySetInnerHTML={{
          __html: guvenliHtml((s.ortak ? s.ortaksizKokHtml : undefined) ?? s.kokHtml ?? `<p>${kacisla(s.kok)}</p>`),
        }}
      />

      <div className="space-y-1.5">
        {s.secenekler.map((metin, i) => {
          const seciliDogru = s.dogruIndex === i;
          return (
            <label
              key={i}
              className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 transition ${
                seciliDogru
                  ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                  : "border-slate-200/80 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name={p.radyoGrupAdi}
                aria-label={`${HARFLER[i]} doğru`}
                checked={seciliDogru}
                onChange={() => p.onDogruSec(i)}
                className="mt-1 accent-emerald-700"
              />
              <span>
                <b className="mr-1">{HARFLER[i]})</b>
                {metin}
              </span>
            </label>
          );
        })}
      </div>

      {s.uyari && aktarilabilir && (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <UyariSimgesi className="h-4 w-4 shrink-0" />
          <span>{s.uyari}</span>
        </p>
      )}
      {s.aktarimEngelleri.map((e) => (
        <p key={e} className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700">
          <HataSimgesi className="h-4 w-4 shrink-0" />
          <span>{e}</span>
        </p>
      ))}
    </article>
  );
}
