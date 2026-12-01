// Word önizlemesindeki seçili sorulardan toplu kayıt satırlarını ve grup tanımlarını üretir.
import type { GrupTanimi } from "../depo";
import { aktarilabilirSoru, type OnizSoru } from "./soru-aktarim-onizleme";

export type KayitPlaniKaynagi = {
  sorular: OnizSoru[];
  secili: boolean[];
  grupSakla: Record<string, boolean>;
};

export type KayitPlaniSatiri = {
  soru: OnizSoru;
  grupsuz: boolean;
};

export type KayitPlani = {
  satirlar: KayitPlaniSatiri[];
  gruplar: GrupTanimi[];
};

export const aralikAnahtari = (s: OnizSoru): string | null =>
  s.ortak ? `${s.ortak.ilk}-${s.ortak.son}` : null;

export function kayitPlaniKur(kaynaklar: readonly KayitPlaniKaynagi[]): KayitPlani {
  const satirlar: KayitPlaniSatiri[] = [];
  const gruplar: GrupTanimi[] = [];

  for (const k of kaynaklar) {
    const seciliSayisi = new Map<string, number>();
    k.sorular.forEach((s, si) => {
      const a = aralikAnahtari(s);
      if (a !== null && k.secili[si] && aktarilabilirSoru(s)) {
        seciliSayisi.set(a, (seciliSayisi.get(a) ?? 0) + 1);
      }
    });

    const kaynakGruplari = new Map<string, GrupTanimi>();
    k.sorular.forEach((soru, si) => {
      if (!k.secili[si] || !aktarilabilirSoru(soru)) return;
      const a = aralikAnahtari(soru);
      if (
        a !== null &&
        soru.ortak !== undefined &&
        k.grupSakla[a] !== false &&
        (seciliSayisi.get(a) ?? 0) >= 2
      ) {
        const indeks = satirlar.length;
        satirlar.push({ soru, grupsuz: false });
        let grup = kaynakGruplari.get(a);
        if (!grup) {
          grup = { ortakHtml: soru.ortak.html, indeksler: [] };
          kaynakGruplari.set(a, grup);
          gruplar.push(grup);
        }
        grup.indeksler.push(indeks);
      } else {
        satirlar.push({ soru, grupsuz: true });
      }
    });
  }

  return { satirlar, gruplar };
}

/** Bir ortak metin aralığının başlığı yalnız o aralığın ilk sorusunda gösterilir. */
export function grupBasligiGosterilir(sorular: readonly OnizSoru[]): boolean[] {
  const gosterilen = new Set<string>();
  return sorular.map((s) => {
    const a = aralikAnahtari(s);
    if (a === null || gosterilen.has(a)) return false;
    gosterilen.add(a);
    return true;
  });
}
