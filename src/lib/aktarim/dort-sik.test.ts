// HIZLITEST uyarlaması: 4 ya da 5 şık geçerli; anahtar eksikse varsayılan A.
import { describe, expect, it } from "vitest";
import { soruAyristir } from "./soru-parse";
import { soruAyristirHtml } from "./soru-parse-html";
import { aktarilabilirSoru, onizSoruYap } from "./soru-aktarim-onizleme";

const dortluMetin = (anahtar: string) =>
  ["1. Birinci kök sorusu nedir?", "A) bir", "B) iki", "C) üç", "D) dört",
   "2. İkinci kök sorusu nedir?", "A) beş", "B) altı", "C) yedi", "D) sekiz",
   "3. Üçüncü kök sorusu nedir?", "A) dokuz", "B) on", "C) on bir", "D) on iki",
   anahtar].join("\n");

describe("4 şık", () => {
  it("4 şıklı soru engelsiz ve aktarılabilir, anahtar kullanılır", () => {
    const s = soruAyristir(dortluMetin("Cevap Anahtarı\n1-C 2-A 3-D")).sorular.map((x) => onizSoruYap(x));
    expect(s).toHaveLength(3);
    expect(s.map((x) => x.secenekler.length)).toEqual([4, 4, 4]);
    expect(s.map((x) => x.dogruIndex)).toEqual([2, 0, 3]);
    expect(s.every((x) => x.dogruKaynak === "anahtar" && aktarilabilirSoru(x))).toBe(true);
  });

  it("4 şıklı anahtarsız soru varsayılan A ve uyarı", () => {
    const s = onizSoruYap(soruAyristir(dortluMetin("")).sorular[0]);
    expect(s.dogruIndex).toBe(0);
    expect(s.dogruKaynak).toBe("varsayilan");
    expect(s.uyari).toMatch(/varsayılan A/);
    expect(aktarilabilirSoru(s)).toBe(true);
  });

  it("kısmi anahtar: anahtarda olmayanlar varsayılan A", () => {
    const s = soruAyristir(dortluMetin("Cevap Anahtarı\n1-B")).sorular.map((x) => onizSoruYap(x));
    expect(s.map((x) => [x.dogruIndex, x.dogruKaynak])).toEqual([[1, "anahtar"], [0, "varsayilan"], [0, "varsayilan"]]);
  });

  it("3 şık engel, iletide 4 ya da 5", () => {
    const html = "<p>1. Kök sorusu nedir?</p><p>A) bir</p><p>B) iki</p><p>C) üç</p>";
    const s = onizSoruYap(soruAyristirHtml(html).sorular[0]);
    expect(s.aktarimEngelleri.join(" ")).toMatch(/3 şık bulundu \(4 ya da 5 olmalı\)/);
    expect(aktarilabilirSoru(s)).toBe(false);
  });

  it("HTML yolunda da 4 şık aktarılabilir", () => {
    const html = "<p>1. Kök sorusu nedir?</p><p>A) bir</p><p>B) iki</p><p>C) üç</p><p>D) dört</p>";
    const s = onizSoruYap(soruAyristirHtml(html).sorular[0]);
    expect(s.secenekler).toEqual(["bir", "iki", "üç", "dört"]);
    expect(s.aktarimEngelleri).toEqual([]);
    expect(aktarilabilirSoru(s)).toBe(true);
    expect(s.dogruIndex).toBe(0);
  });
});
