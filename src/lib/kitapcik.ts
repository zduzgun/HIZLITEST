// Kitapçık karıştırma motoru (saf). Her kitapçık kendi rastgele tohumunu alır;
// soru sırası (grup blokları korunarak) ve şık sırası bağımsız karıştırılır.
import type { EvrakSoru, Kitapcik, KitapcikOge } from "./tipler";

export const HARFLER = ["A", "B", "C", "D", "E"] as const;

/** Her çağrıda yeni bir [0,1) üreteci döndüren fabrika. */
export type UretecFabrikasi = () => () => number;

function mulberry32(tohum: number): () => number {
  let t = tohum >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const guvenliUretec: UretecFabrikasi = () => {
  const tohum = new Uint32Array(1);
  crypto.getRandomValues(tohum);
  return mulberry32(tohum[0]);
};

function karistir<T>(dizi: T[], rastgele: () => number): T[] {
  const a = [...dizi];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rastgele() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Grupsuz her soru tek birim; aynı grubun soruları grupSira sırasıyla tek birim. */
function birimler(sorular: EvrakSoru[]): number[][] {
  const sonuc: number[][] = [];
  const gruplar = new Map<string, number[]>();
  sorular.forEach((s, i) => {
    if (s.grupAnahtari === null) {
      sonuc.push([i]);
      return;
    }
    let grup = gruplar.get(s.grupAnahtari);
    if (!grup) {
      grup = [];
      gruplar.set(s.grupAnahtari, grup);
      sonuc.push(grup);
    }
    grup.push(i);
  });
  for (const grup of gruplar.values()) {
    grup.sort((a, b) => (sorular[a].grupSira ?? 0) - (sorular[b].grupSira ?? 0));
  }
  return sonuc;
}

function kitapcikDerle(sorular: EvrakSoru[], harf: string, rastgele: () => number): Kitapcik {
  const sira = karistir(birimler(sorular), rastgele).flat();
  const ogeler: KitapcikOge[] = sira.map((soruSira) => {
    const soru = sorular[soruSira];
    const indeksler = soru.secenekler.map((_, i) => i);
    const sikDizilimi = soru.siklariKaristirma ? karistir(indeksler, rastgele) : indeksler;
    const dogruGosterilen = sikDizilimi.findIndex((orij) => soru.secenekler[orij].dogru);
    if (dogruGosterilen < 0) throw new Error(`Soru ${soruSira + 1}: doğru şık yok.`);
    return { soruSira, sikDizilimi, dogruHarf: HARFLER[dogruGosterilen] };
  });
  return { harf, ogeler };
}

export function kitapciklariDerle(
  sorular: EvrakSoru[],
  harfler: string[],
  rastgeleUret: UretecFabrikasi = guvenliUretec,
): Kitapcik[] {
  if (sorular.length === 0) throw new Error("Sınavda en az bir soru olmalı.");
  if (harfler.length === 0 || harfler.length > HARFLER.length) {
    throw new Error("Kitapçık sayısı 1 ile 5 arasında olmalı.");
  }
  for (const h of harfler) {
    if (!(HARFLER as readonly string[]).includes(h)) throw new Error(`Geçersiz kitapçık harfi: ${h}`);
  }
  return harfler.map((h) => kitapcikDerle(sorular, h, rastgeleUret()));
}

export function grupYonergesi(ilk: number, son: number): string {
  return `${ilk}-${son}. soruları aşağıdaki metne göre yanıtlayınız.`;
}
