// Havuz listesindeki tek soru: grup işareti, konu, şık sayısı, son kullanım, kök ve işlem düğmeleri.
import { guvenliHtml } from "../../lib/guvenli-html";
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
  onDuzenle: () => void;
  onSil: () => void;
  onGrubuCoz: (grupId: number) => void;
};

export default function SoruKarti(p: Ozellikler) {
  const s = p.soru;
  const etiket = kullanimEtiketi(s.sonKullanimSirasi);
  return (
    <article className={`rounded border bg-white p-3 ${s.grupId !== null ? "border-teal-300" : "border-slate-200"}`}>
      {p.grupKipi && s.grupId === null && (
        <label className="mb-1 flex items-center gap-2 text-sm">
          <input type="checkbox" aria-label={`Gruba al: soru ${p.sira}`} checked={p.grupSecili} onChange={(e) => p.onGrupSec(e.target.checked)} />
          Gruba al
        </label>
      )}
      {s.grupId !== null && s.grupSira === 0 && s.grupOrtakHtml && (
        <div className="mb-2 rounded bg-teal-50 p-2 text-sm" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.grupOrtakHtml) }} />
      )}
      <div className="mb-1 flex flex-wrap gap-2 text-xs text-slate-500">
        {s.grupId !== null && <span className="rounded bg-teal-700 px-1.5 text-white">Grup</span>}
        <span>{p.konuAdi}</span>
        <span>{s.secenekler.length} şık</span>
        {etiket && <span className="text-amber-700">{etiket}</span>}
      </div>
      <div className="soru-onizleme" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.kokHtml) }} />
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={p.onDuzenle} className="rounded border px-2 py-0.5 text-sm">Düzenle</button>
        <button type="button" onClick={p.onSil} className="rounded border border-red-200 px-2 py-0.5 text-sm text-red-700">Sil</button>
        {s.grupId !== null && (
          <button type="button" onClick={() => p.onGrubuCoz(s.grupId!)} className="rounded border px-2 py-0.5 text-sm">Grubu çöz</button>
        )}
      </div>
    </article>
  );
}
