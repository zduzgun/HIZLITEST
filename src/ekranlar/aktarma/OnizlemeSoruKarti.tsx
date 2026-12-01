// Aktarma önizlemesindeki tek soru kartı: aktar kutusu, şık sabitliği, kök, doğru şık seçimi ve engeller.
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

  return (
    <article className={`rounded border p-3 text-sm ${aktarilabilir ? "border-slate-200 bg-white" : "border-red-200 bg-red-50/40"}`}>
      <label className="mb-1 flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          aria-label={`Aktar: soru ${s.no}`}
          disabled={!aktarilabilir}
          checked={p.secili && aktarilabilir}
          onChange={(e) => p.onSeciliDegis(e.target.checked)}
        />
        Soru {s.no}
      </label>
      <label className="mb-1 flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          aria-label={`Şıkların yeri sabit: soru ${s.no}`}
          checked={s.siklariSabit}
          onChange={(e) => p.onSikSabitDegis(e.target.checked)}
        />
        Şıkların yeri sabit kalsın (kitapçıklarda karıştırılmaz)
      </label>
      {/* Ortak metin grup kutusunda gösterildiği için kökte yalnız sorunun kendisi görünür. */}
      <div dangerouslySetInnerHTML={{ __html: guvenliHtml((s.ortak ? s.ortaksizKokHtml : undefined) ?? s.kokHtml ?? `<p>${kacisla(s.kok)}</p>`) }} />
      <div className="mt-1 space-y-0.5">
        {s.secenekler.map((metin, i) => (
          <label key={i} className="flex items-start gap-2">
            <input
              type="radio"
              name={p.radyoGrupAdi}
              aria-label={`${HARFLER[i]} doğru`}
              checked={s.dogruIndex === i}
              onChange={() => p.onDogruSec(i)}
            />
            <span><b>{HARFLER[i]})</b> {metin}</span>
          </label>
        ))}
      </div>
      {s.uyari && aktarilabilir && <p className="mt-1 text-amber-700">{s.uyari}</p>}
      {s.aktarimEngelleri.map((e) => <p key={e} className="mt-1 text-red-700">{e}</p>)}
    </article>
  );
}
