// Aktarılan tek bir kaynağın (dosya ya da yapıştırılan metin) önizleme bölümü: başlık, uyarılar, grup kutusu ve sorular.
import { aralikAnahtari, grupBasligiGosterilir } from "../../lib/aktarim/kayit-plani";
import { aktarilabilirSoru, type OnizSoru } from "../../lib/aktarim/soru-aktarim-onizleme";
import { guvenliHtml } from "../../lib/guvenli-html";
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
  onSikSabitDegis: (soruIndex: number, sabit: boolean) => void;
  onDogruSec: (soruIndex: number, secenekIndex: number) => void;
};

export default function KaynakBolumu(p: Ozellikler) {
  const { kaynak: k, kaynakIndex } = p;
  const baslikId = `kaynak-${kaynakIndex}`;
  const aktarilabilir = k.sorular.filter(aktarilabilirSoru).length;
  const grupBasliklari = grupBasligiGosterilir(k.sorular);

  return (
    <section aria-labelledby={baslikId} className="space-y-2">
      <h3 id={baslikId} className="font-semibold">
        {k.ad} · {k.sorular.length} soru, {aktarilabilir} aktarılabilir
      </h3>
      {k.uyarilar.map((u) => <p key={u} className="text-sm text-amber-700">{u}</p>)}
      {k.sorular.length === 0 && <p className="text-sm text-slate-600">Bu dosyada numaralı soru bulunamadı.</p>}
      {k.sorular.map((s, si) => {
        const a = aralikAnahtari(s);
        return (
          <div key={`${s.no}-${si}`} className="space-y-2">
            {grupBasliklari[si] && s.ortak && a !== null && (
              <div className="rounded border border-teal-200 bg-teal-50/50 p-2 text-sm">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={k.grupSakla[a] !== false}
                    onChange={(e) => p.onGrupSaklaDegis(a, e.target.checked)}
                    aria-label={`${s.ortak.ilk}-${s.ortak.son}. sorular grup olarak saklansın`}
                  />
                  {s.ortak.ilk}-{s.ortak.son}. sorular grup olarak saklansın (ortak metin bir kez basılır)
                </label>
                <div className="mt-1" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.ortak.html) }} />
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
    </section>
  );
}
