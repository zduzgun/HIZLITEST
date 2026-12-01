// Tohumlu rastgele üreteç ve karıştırma (kitapçık derleme ve rastgele doldurma ortak kullanır).

/** Verilen 32 bitlik tohumdan [0,1) değerler üreten mulberry32 üreteci. */
export function mulberry32(tohum: number): () => number {
  let t = tohum >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates; girdiyi değiştirmez, karıştırılmış kopyayı döndürür. */
export function karistir<T>(dizi: T[], rastgele: () => number): T[] {
  const a = [...dizi];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rastgele() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
