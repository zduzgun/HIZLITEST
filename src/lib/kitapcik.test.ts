import { describe, expect, it } from "vitest";
import { HARFLER, grupYonergesi, kitapciklariDerle } from "./kitapcik";
import type { EvrakSoru } from "./tipler";

// Sentetik 30 soru, 5 şık. 3 soruda şıklar sabit, 3 soru "g1" grubunda.
function sentetikSorular(): EvrakSoru[] {
  return Array.from({ length: 30 }, (_, i) => ({
    kaynakSoruId: i + 1,
    kokHtml: `<p>Soru ${i + 1}</p>`,
    secenekler: Array.from({ length: 5 }, (_, s) => ({ html: `S${i + 1}-${s}`, dogru: s === i % 5 })),
    siklariKaristirma: ![3, 4, 5].includes(i),
    grupAnahtari: i >= 10 && i <= 12 ? "g1" : null,
    grupSira: i >= 10 && i <= 12 ? i - 10 : null,
    grupOrtakHtml: i >= 10 && i <= 12 ? "<p>Ortak metin</p>" : null,
  }));
}

function sabitUretec(tohum: number): () => () => number {
  return () => {
    let t = tohum >>> 0;
    return () => {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  };
}

const sorular = sentetikSorular();

describe("kitapciklariDerle", () => {
  it("her kitapçık soruların bir permütasyonu", () => {
    const kitapciklar = kitapciklariDerle(sorular, ["A", "B", "C", "D"]);
    expect(kitapciklar.map((k) => k.harf)).toEqual(["A", "B", "C", "D"]);
    for (const k of kitapciklar) {
      expect(k.ogeler.map((o) => o.soruSira).sort((a, b) => a - b)).toEqual([...Array(30).keys()]);
    }
  });

  it("şık dizilimi her soruda bir permütasyon", () => {
    for (const k of kitapciklariDerle(sorular, ["A", "B"])) {
      for (const o of k.ogeler) {
        expect([...o.sikDizilimi].sort()).toEqual([0, 1, 2, 3, 4]);
      }
    }
  });

  it("cevap anahtarı doğru şıkkı gösterir", () => {
    for (const k of kitapciklariDerle(sorular, ["A", "B"])) {
      for (const o of k.ogeler) {
        const gosterilen = HARFLER.indexOf(o.dogruHarf as (typeof HARFLER)[number]);
        const orijinal = o.sikDizilimi[gosterilen];
        expect(sorular[o.soruSira].secenekler[orijinal].dogru).toBe(true);
      }
    }
  });

  it("şıkları karıştırma kapalı soruda şıklar yerinde", () => {
    for (const k of kitapciklariDerle(sorular, ["A", "B", "C", "D"])) {
      for (const o of k.ogeler.filter((o) => [3, 4, 5].includes(o.soruSira))) {
        expect(o.sikDizilimi).toEqual([0, 1, 2, 3, 4]);
      }
    }
  });

  it("şık karıştırma açıkken en az bir soruda dizilim değişir", () => {
    const k = kitapciklariDerle(sorular, ["A"])[0];
    expect(k.ogeler.some((o) => o.sikDizilimi.join() !== "0,1,2,3,4")).toBe(true);
  });

  it("grup tek blok, iç sıra korunur", () => {
    for (const k of kitapciklariDerle(sorular, ["A", "B", "C", "D"])) {
      const konumlar = k.ogeler
        .map((o, i) => ({ sira: o.soruSira, i }))
        .filter((x) => x.sira >= 10 && x.sira <= 12);
      expect(konumlar.map((x) => x.sira)).toEqual([10, 11, 12]);
      expect(konumlar[2].i - konumlar[0].i).toBe(2);
    }
  });

  it("A dahil iki üretim farklı", () => {
    const a1 = kitapciklariDerle(sorular, ["A"])[0];
    const a2 = kitapciklariDerle(sorular, ["A"])[0];
    expect(a1.ogeler.map((o) => o.soruSira)).not.toEqual(a2.ogeler.map((o) => o.soruSira));
  });

  it("A kitapçığı da karıştırılır", () => {
    const a = kitapciklariDerle(sorular, ["A"])[0];
    expect(a.ogeler.map((o) => o.soruSira)).not.toEqual([...Array(30).keys()]);
  });

  it("aynı tohum aynı sonuç", () => {
    const k1 = kitapciklariDerle(sorular, ["A", "B"], sabitUretec(42));
    const k2 = kitapciklariDerle(sorular, ["A", "B"], sabitUretec(42));
    expect(k1).toEqual(k2);
  });

  it("kitapçıklar ayrı tohum alır", () => {
    const [a, b] = kitapciklariDerle(sorular, ["A", "B"]);
    expect(a.ogeler.map((o) => o.soruSira)).not.toEqual(b.ogeler.map((o) => o.soruSira));
  });

  it("4 şıklı sorularda harfler A-D", () => {
    const dortlu: EvrakSoru[] = sorular.slice(0, 8).map((s, i) => ({
      ...s,
      grupAnahtari: null,
      grupSira: null,
      secenekler: Array.from({ length: 4 }, (_, j) => ({ html: `x${j}`, dogru: j === i % 4 })),
    }));
    for (const o of kitapciklariDerle(dortlu, ["A"])[0].ogeler) {
      expect(["A", "B", "C", "D"]).toContain(o.dogruHarf);
      expect(o.sikDizilimi).toHaveLength(4);
    }
  });

  it("boş liste hata verir", () => {
    expect(() => kitapciklariDerle([], ["A"])).toThrow();
  });

  it("geçersiz harf hata verir", () => {
    expect(() => kitapciklariDerle(sorular, ["F"])).toThrow();
    expect(() => kitapciklariDerle(sorular, [])).toThrow();
  });
});

describe("grupYonergesi", () => {
  it("numaraları yazar", () => {
    expect(grupYonergesi(5, 7)).toBe("5-7. soruları aşağıdaki metne göre yanıtlayınız.");
  });
});
