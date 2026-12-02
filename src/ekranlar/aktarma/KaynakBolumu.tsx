// Aktarılan tek bir kaynağın (dosya ya da yapıştırılan metin) önizleme bölümü: başlık, uyarılar, grup kutusu ve sorular.
import { DosyaSimgesi, UyariSimgesi } from "../../bilesenler/Simgeler";
import { aralikAnahtari, grupBasligiGosterilir } from "../../lib/aktarim/kayit-plani";
import { aktarilabilirSoru, type OnizSoru } from "../../lib/aktarim/soru-aktarim-onizleme";
import { guvenliHtml } from "../../lib/guvenli-html";
import { dosyaSimgeTuru } from "./DosyaSeridi";
import OnizlemeSoruKarti from "./OnizlemeSoruKarti";

export type Kaynak = {
  anahtar: string;
  ad: string;
  sorular: OnizSoru[];
  secili: boolean[];
  uyarilar: string[];
  /** Ortak metin aralığı ("ilk-son") -> grup olarak saklansın mı (varsayılan evet). */
  grupSakla: Record<string, boolean>;
};

type Ozellikler = {
  kaynak: Kaynak;
  kaynakIndex: number;
  onGrupSaklaDegis: (aralik: string, sakla: boolean) => void;
  onSeciliDegis: (soruIndex: number, secili: boolean) => void;
  onTumunuSec?: (secili: boolean) => void;
  onSikSabitDegis: (soruIndex: number, sabit: boolean) => void;
  onDogruSec: (soruIndex: number, secenekIndex: number) => void;
};

export default function KaynakBolumu(p: Ozellikler) {
  const { kaynak: k, kaynakIndex } = p;
  const baslikId = `kaynak-${kaynakIndex}`;
  const aktarilabilir = k.sorular.filter(aktarilabilirSoru).length;
  const hepsiSecili =
    aktarilabilir > 0 && k.sorular.every((s, si) => !aktarilabilirSoru(s) || k.secili[si]);
  const grupBasliklari = grupBasligiGosterilir(k.sorular);

  return (
    <section aria-labelledby={baslikId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <DosyaSimgesi tur={dosyaSimgeTuru(k.anahtar, k.ad)} className="h-7 w-7 shrink-0" />
          <h3 id={baslikId} className="font-semibold text-slate-900">
            {k.ad} · {k.sorular.length} soru, {aktarilabilir} aktarılabilir
          </h3>
        </div>
        {aktarilabilir > 0 && p.onTumunuSec && (
          <button
            type="button"
            onClick={() => p.onTumunuSec!(!hepsiSecili)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {hepsiSecili ? "Seçimi kaldır" : "Tümünü seç"}
          </button>
        )}
      </div>

      <div className="space-y-3 p-4">
        {k.uyarilar.map((u) => (
          <div key={u} className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-sm text-amber-800">
            <UyariSimgesi className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{u}</span>
          </div>
        ))}
        {k.sorular.length === 0 && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
            Bu dosyada numaralı soru bulunamadı.
          </p>
        )}
        {k.sorular.map((s, si) => {
          const a = aralikAnahtari(s);
          return (
            <div key={`${s.no}-${si}`} className="space-y-2">
              {grupBasliklari[si] && s.ortak && a !== null && (
                <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3 text-sm">
                  <label className="flex items-center gap-2 font-medium text-teal-950">
                    <input
                      type="checkbox"
                      checked={k.grupSakla[a] !== false}
                      onChange={(e) => p.onGrupSaklaDegis(a, e.target.checked)}
                      aria-label={`${s.ortak.ilk}-${s.ortak.son}. sorular grup olarak saklansın`}
                      className="accent-teal-700"
                    />
                    {s.ortak.ilk}-{s.ortak.son}. sorular grup olarak saklansın (ortak metin bir kez basılır)
                  </label>
                  <div className="prose-soru mt-2" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.ortak.html) }} />
                </div>
              )}
              <OnizlemeSoruKarti
                soru={s}
                secili={k.secili[si]}
                radyoGrupAdi={`dogru-${kaynakIndex}-${si}`}
                onSeciliDegis={(secili) => p.onSeciliDegis(si, secili)}
                onSikSabitDegis={(sabit) => p.onSikSabitDegis(si, sabit)}
                onDogruSec={(secenekIndex) => p.onDogruSec(si, secenekIndex)}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
