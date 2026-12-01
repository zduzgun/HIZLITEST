import { describe, expect, it } from "vitest";
import { grupBasligiGosterilir, kayitPlaniKur } from "./kayit-plani";
import { onizSoruYap, type OnizSoru } from "./soru-aktarim-onizleme";

const siklar = ["A şıkkı", "B şıkkı", "C şıkkı", "D şıkkı", "E şıkkı"];

function soru(no: number, ortak?: { ilk: number; son: number; html: string }): OnizSoru {
  return onizSoruYap({
    no,
    kok: `Soru ${no}`,
    kokHtml: ortak ? `${ortak.html}<p>Soru ${no}</p>` : `<p>Soru ${no}</p>`,
    secenekler: siklar,
    dogruIndex: 0,
    ...(ortak ? { ortak, ortaksizKokHtml: `<p>Soru ${no}</p>` } : {}),
  });
}

function eksikSoru(no: number, ortak?: { ilk: number; son: number; html: string }): OnizSoru {
  return onizSoruYap({
    no,
    kok: `Eksik ${no}`,
    kokHtml: null,
    secenekler: ["a", "b"],
    dogruIndex: null,
    aktarimEngelleri: ["2 şık bulundu (4 ya da 5 olmalı)."],
    ...(ortak ? { ortak, ortaksizKokHtml: `<p>Eksik ${no}</p>` } : {}),
  });
}

describe("kayitPlaniKur", () => {
  it("aktarılamaz (eksik) sorular ve seçilmemiş sorular atlanır", () => {
    const s1 = soru(1);
    const s2 = eksikSoru(2);
    const s3 = soru(3);
    const s4 = soru(4);

    const sonuc = kayitPlaniKur([
      { sorular: [s1, s2, s3, s4], secili: [true, true, false, true], grupSakla: {} },
    ]);

    expect(sonuc.satirlar).toEqual([
      { soru: s1, grupsuz: true },
      { soru: s4, grupsuz: true },
    ]);
    expect(sonuc.gruplar).toEqual([]);
  });

  it("aynı ortak metin aralığından en az iki soru seçiliyse grup olur, tek soru seçiliyse grupsuz kaydedilir", () => {
    const ortak = { ilk: 1, son: 2, html: "<p>Ortak vaka</p>" };
    const s1 = soru(1, ortak);
    const s2 = soru(2, ortak);

    const ikili = kayitPlaniKur([
      { sorular: [s1, s2], secili: [true, true], grupSakla: {} },
    ]);
    expect(ikili.satirlar).toEqual([
      { soru: s1, grupsuz: false },
      { soru: s2, grupsuz: false },
    ]);
    expect(ikili.gruplar).toEqual([{ ortakHtml: "<p>Ortak vaka</p>", indeksler: [0, 1] }]);

    const tekli = kayitPlaniKur([
      { sorular: [s1, s2], secili: [true, false], grupSakla: {} },
    ]);
    expect(tekli.satirlar).toEqual([{ soru: s1, grupsuz: true }]);
    expect(tekli.gruplar).toEqual([]);

    const ikincisiEksik = kayitPlaniKur([
      { sorular: [s1, eksikSoru(2, ortak)], secili: [true, true], grupSakla: {} },
    ]);
    expect(ikincisiEksik.satirlar).toEqual([{ soru: s1, grupsuz: true }]);
    expect(ikincisiEksik.gruplar).toEqual([]);
  });

  it("grupSakla[aralik] === false ise sorular grupsuz kaydedilir", () => {
    const ortak = { ilk: 3, son: 4, html: "<p>Ortak metin</p>" };
    const s3 = soru(3, ortak);
    const s4 = soru(4, ortak);

    const kapatilmis = kayitPlaniKur([
      { sorular: [s3, s4], secili: [true, true], grupSakla: { "3-4": false } },
    ]);
    expect(kapatilmis.satirlar).toEqual([
      { soru: s3, grupsuz: true },
      { soru: s4, grupsuz: true },
    ]);
    expect(kapatilmis.gruplar).toEqual([]);

    const acik = kayitPlaniKur([
      { sorular: [s3, s4], secili: [true, true], grupSakla: { "3-4": true } },
    ]);
    expect(acik.satirlar).toEqual([
      { soru: s3, grupsuz: false },
      { soru: s4, grupsuz: false },
    ]);
    expect(acik.gruplar).toEqual([{ ortakHtml: "<p>Ortak metin</p>", indeksler: [0, 1] }]);
  });

  it("iki ayrı dosyada aynı aralık varken gruplar birleşmez; birinde tek soru seçiliyse yalnız o grupsuz olur", () => {
    const ortakA = { ilk: 1, son: 2, html: "<p>Dosya A vakası</p>" };
    const ortakB = { ilk: 1, son: 2, html: "<p>Dosya B vakası</p>" };
    const a1 = soru(1, ortakA);
    const a2 = soru(2, ortakA);
    const b1 = soru(1, ortakB);
    const b2 = soru(2, ortakB);

    const karisik = kayitPlaniKur([
      { sorular: [a1, a2], secili: [true, false], grupSakla: {} },
      { sorular: [b1, b2], secili: [true, true], grupSakla: {} },
    ]);
    expect(karisik.satirlar).toEqual([
      { soru: a1, grupsuz: true },
      { soru: b1, grupsuz: false },
      { soru: b2, grupsuz: false },
    ]);
    expect(karisik.gruplar).toEqual([{ ortakHtml: "<p>Dosya B vakası</p>", indeksler: [1, 2] }]);

    const ikisiDeGrup = kayitPlaniKur([
      { sorular: [a1, a2], secili: [true, true], grupSakla: {} },
      { sorular: [b1, b2], secili: [true, true], grupSakla: {} },
    ]);
    expect(ikisiDeGrup.gruplar).toEqual([
      { ortakHtml: "<p>Dosya A vakası</p>", indeksler: [0, 1] },
      { ortakHtml: "<p>Dosya B vakası</p>", indeksler: [2, 3] },
    ]);
  });

  it("grup indeksler değerleri satirlar dizisindeki konumları gösterir, elenen sorular indeksleri kaydırmaz", () => {
    const ortak46 = { ilk: 4, son: 6, html: "<p>Vaka 4-6</p>" };
    const ortak23 = { ilk: 2, son: 3, html: "<p>Vaka 2-3</p>" };
    const k1s3 = soru(3);
    const k1s4 = soru(4, ortak46);
    const k1s6 = soru(6, ortak46);
    const k2s2 = soru(2, ortak23);
    const k2s3 = soru(3, ortak23);

    const sonuc = kayitPlaniKur([
      {
        sorular: [soru(1), eksikSoru(2), k1s3, k1s4, soru(5, ortak46), k1s6],
        secili: [false, true, true, true, false, true],
        grupSakla: {},
      },
      {
        sorular: [eksikSoru(1), k2s2, k2s3],
        secili: [true, true, true],
        grupSakla: {},
      },
    ]);

    expect(sonuc.satirlar).toEqual([
      { soru: k1s3, grupsuz: true },
      { soru: k1s4, grupsuz: false },
      { soru: k1s6, grupsuz: false },
      { soru: k2s2, grupsuz: false },
      { soru: k2s3, grupsuz: false },
    ]);
    expect(sonuc.gruplar).toEqual([
      { ortakHtml: "<p>Vaka 4-6</p>", indeksler: [1, 2] },
      { ortakHtml: "<p>Vaka 2-3</p>", indeksler: [3, 4] },
    ]);
  });
});

describe("grupBasligiGosterilir", () => {
  it("boş listede ve ortak metinsiz sorularda başlık gösterilmez", () => {
    expect(grupBasligiGosterilir([])).toEqual([]);
    expect(grupBasligiGosterilir([soru(1), soru(2)])).toEqual([false, false]);
  });

  it("her aralığın başlığı yalnız ilk sorusunda gösterilir; aynı kaynaktaki iki ayrı aralık ayrı ayrı işaretlenir", () => {
    const ortak23 = { ilk: 2, son: 3, html: "<p>İlk vaka</p>" };
    const ortak57 = { ilk: 5, son: 7, html: "<p>İkinci vaka</p>" };
    const sorular = [
      soru(1),
      soru(2, ortak23),
      soru(3, ortak23),
      soru(4),
      soru(5, ortak57),
      soru(6, ortak57),
      soru(7, ortak57),
    ];

    expect(grupBasligiGosterilir(sorular)).toEqual([
      false,
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
  });
});
