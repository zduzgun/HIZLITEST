import { describe, expect, it } from "vitest";
import { karistir, mulberry32 } from "./rastgele";

describe("mulberry32", () => {
  it("aynı tohum aynı diziyi, farklı tohum farklı diziyi üretir; değerler [0,1) içindedir", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(43);
    const da = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(da);
    expect([c(), c(), c()]).not.toEqual(da);
    expect(da.every((x) => x >= 0 && x < 1)).toBe(true);
  });
});

describe("karistir", () => {
  it("girdiyi değiştirmeden bir permütasyon döndürür; aynı üreteçle aynı sonuç", () => {
    const dizi = [1, 2, 3, 4, 5, 6, 7, 8];
    const once = [...dizi];
    const s1 = karistir(dizi, mulberry32(7));
    const s2 = karistir(dizi, mulberry32(7));
    expect(dizi).toEqual(once);
    expect([...s1].sort((x, y) => x - y)).toEqual(once);
    expect(s2).toEqual(s1);
  });
});
