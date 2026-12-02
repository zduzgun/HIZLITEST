// Havuz listesindeki tek soru: grup işareti, konu, şık sayısı, son kullanım, kök, şık özeti ve işlem düğmeleri.
import { CopSimgesi, KalemSimgesi } from "../../bilesenler/Simgeler";
import { guvenliHtml } from "../../lib/guvenli-html";
import { HARFLER } from "../../lib/kitapcik";
import { kullanimEtiketi } from "../../lib/metinler";
import type { Soru } from "../../lib/tipler";

type Ozellikler = {
  soru: Soru;
  /** Listedeki sırası (1'den başlar); erişilebilir adlarda kullanılır. */
  sira: number;
  konuAdi: string;
  /** Grup yapma kipi açıksa grupsuz sorularda "Gruba al" kutusu görünür. */
  grupKipi: boolean;
  grupSecili: boolean;
  onGrupSec: (secili: boolean) => void;
  /** Toplu silme kipi açıksa "Silmek için seç" kutusu görünür. */
  topluSilKipi?: boolean;
  silSecili?: boolean;
  onSilSec?: (secili: boolean) => void;
  onDuzenle: () => void;
  onSil: () => void;
  onGrubuCoz: (grupId: number) => void;
};

export default function SoruKarti(p: Ozellikler) {
  const s = p.soru;
  const etiket = kullanimEtiketi(s.sonKullanimSirasi);
  return (
    <article
      className={`rounded-xl border bg-white p-4 shadow-2xs transition ${
        p.topluSilKipi && p.silSecili
          ? "border-rose-300 ring-1 ring-rose-100"
          : s.grupId !== null
            ? "border-teal-300 ring-1 ring-teal-100"
            : "border-slate-200/80 hover:border-slate-300"
      }`}
    >
      {p.topluSilKipi && (
        <label className="mb-2.5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-1.5 text-sm font-medium text-rose-950">
          <input
            type="checkbox"
            aria-label={`Silmek için seç: soru ${p.sira}`}
            checked={Boolean(p.silSecili)}
            onChange={(e) => p.onSilSec?.(e.target.checked)}
            className="accent-rose-600"
          />
          Silmek için seç
        </label>
      )}
      {p.grupKipi && s.grupId === null && (
        <label className="mb-2.5 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50/50 px-3 py-1.5 text-sm font-medium text-teal-950">
          <input
            type="checkbox"
            aria-label={`Gruba al: soru ${p.sira}`}
            checked={p.grupSecili}
            onChange={(e) => p.onGrupSec(e.target.checked)}
            className="accent-teal-700"
          />
          Gruba al
        </label>
      )}
      {s.grupId !== null && s.grupSira === 0 && s.grupOrtakHtml && (
        <div
          className="prose-soru mb-3 rounded-lg border border-teal-200 bg-teal-50/60 p-3 text-sm"
          dangerouslySetInnerHTML={{ __html: guvenliHtml(s.grupOrtakHtml) }}
        />
      )}

      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">#{p.sira}</span>
          {s.grupId !== null && (
            <span className="rounded-md bg-teal-700 px-2 py-0.5 font-medium text-white">Grup</span>
          )}
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">{p.konuAdi}</span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">{s.secenekler.length} şık</span>
          {etiket && (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200">
              {etiket}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={p.onDuzenle}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <KalemSimgesi className="h-3.5 w-3.5" />
            <span>Düzenle</span>
          </button>
          {s.grupId !== null && (
            <button
              type="button"
              onClick={() => p.onGrubuCoz(s.grupId!)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Grubu çöz
            </button>
          )}
          <button
            type="button"
            onClick={p.onSil}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
          >
            <CopSimgesi className="h-3.5 w-3.5" />
            <span>Sil</span>
          </button>
        </div>
      </div>

      <div className="soru-onizleme text-sm" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.kokHtml) }} />

      {s.secenekler.length > 0 && (
        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {s.secenekler.map((sec, i) => (
            <div
              key={i}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                sec.dogru
                  ? "border-emerald-200 bg-emerald-50/70 font-medium text-emerald-950"
                  : "border-slate-200/70 bg-slate-50/60 text-slate-700"
              }`}
            >
              <span className={`shrink-0 font-semibold ${sec.dogru ? "text-emerald-700" : "text-slate-500"}`}>
                {HARFLER[i]})
              </span>
              <span className="min-w-0 flex-1" dangerouslySetInnerHTML={{ __html: guvenliHtml(sec.html) }} />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
