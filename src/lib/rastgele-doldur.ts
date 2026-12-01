// Havuzdan konu bazında rastgele soru seçimi (saf).
// Grup soruları bütün olarak alınır ya da hiç alınmaz; son N sınavda kullanılanlar atlanabilir.
import type { Soru } from "./tipler";

export type DoldurmaIstegi = { konuId: number | null; adet: number };

export class YetersizSoruHatasi extends Error {
  constructor(
    public konuId: number | null,
    public istenen: number,
    public uygun: number,
  ) {
    super(`${istenen} soru istendi, uygun ${uygun} soru var.`);
    this.name = "YetersizSoruHatasi";
  }
}

function karistir<T>(dizi: T[], rastgele: () => number): T[] {
  const a = [...dizi];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rastgele() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Konuya uyan, seçilmemiş ve yakın zamanda kullanılmamış birimler (tek soru ya da bütün grup). */
function uygunBirimler(havuz: Soru[], secili: Set<number>, konuId: number | null, haricSonN: number): number[][] {
  const yakinda = (s: Soru) => s.sonKullanimSirasi !== null && s.sonKullanimSirasi <= haricSonN;
  const konuyaUyar = (s: Soru) => konuId === null || s.konuId === konuId;
  const birimler: number[][] = [];
  const gruplar = new Map<number, Soru[]>();
  for (const s of havuz) {
    if (s.grupId === null) {
      if (konuyaUyar(s) && !secili.has(s.id) && !yakinda(s)) birimler.push([s.id]);
    } else {
      const g = gruplar.get(s.grupId) ?? [];
      g.push(s);
      gruplar.set(s.grupId, g);
    }
  }
  for (const uyeler of gruplar.values()) {
    if (!uyeler.some(konuyaUyar)) continue;
    if (uyeler.some((s) => secili.has(s.id) || yakinda(s))) continue;
    birimler.push([...uyeler].sort((a, b) => (a.grupSira ?? 0) - (b.grupSira ?? 0)).map((s) => s.id));
  }
  return birimler;
}

export function rastgeleDoldur(
  havuz: Soru[],
  seciliIdler: number[],
  istekler: DoldurmaIstegi[],
  secenek: { haricSonN: number },
  rastgele: () => number = Math.random,
): number[] {
  const sonuc = [...seciliIdler];
  const secili = new Set(seciliIdler);
  for (const istek of istekler) {
    const birimler = uygunBirimler(havuz, secili, istek.konuId, secenek.haricSonN);
    const secim = birimSec(birimler, istek.adet, rastgele);
    if (!secim) {
      const uygun = birimler.reduce((t, b) => t + b.length, 0);
      throw new YetersizSoruHatasi(istek.konuId, istek.adet, uygun);
    }
    for (const id of secim) {
      sonuc.push(id);
      secili.add(id);
    }
  }
  return sonuc;
}

const DENEME_SAYISI = 50;

/** Rastgele sırada açgözlü doldurur; gruplar yüzünden tam sayıya ulaşamazsa yeni sırayla tekrar dener. */
function birimSec(birimler: number[][], adet: number, rastgele: () => number): number[] | null {
  const deneme = birimler.some((b) => b.length > 1) ? DENEME_SAYISI : 1;
  for (let d = 0; d < deneme; d++) {
    const alinan: number[] = [];
    let kalan = adet;
    for (const birim of karistir(birimler, rastgele)) {
      if (kalan === 0) break;
      if (birim.length > kalan) continue;
      alinan.push(...birim);
      kalan -= birim.length;
    }
    if (kalan === 0) return alinan;
  }
  return null;
}
