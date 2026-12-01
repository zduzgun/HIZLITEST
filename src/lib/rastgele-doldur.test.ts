import { describe, expect, it } from "vitest";
import { YetersizSoruHatasi, rastgeleDoldur } from "./rastgele-doldur";
import type { Soru } from "./tipler";

let sayac = 0;
function soru(over: Partial<Soru> = {}): Soru {
  sayac += 1;
  return {
    id: sayac,
    dersId: 1,
    konuId: 1,
    kokHtml: `<p>${sayac}</p>`,
    secenekler: [],
    siklariKaristirma: true,
    grupId: null,
    grupSira: null,
    grupOrtakHtml: null,
    sonKullanimSirasi: null,
    ...over,
  };
}

describe("rastgeleDoldur", () => {
  it("istenen sayıda, seçili olmayanlardan ekler", () => {
    const havuz = Array.from({ length: 10 }, () => soru());
    const secili = [havuz[0].id, havuz[1].id];
    const sonuc = rastgeleDoldur(havuz, secili, [{ konuId: 1, adet: 3 }], { haricSonN: 0 });
    expect(sonuc).toHaveLength(5);
    expect(sonuc.slice(0, 2)).toEqual(secili);
    expect(new Set(sonuc).size).toBe(5);
  });

  it("konu süzgeci uygulanır, null tüm konular demek", () => {
    const havuz = [...Array.from({ length: 4 }, () => soru({ konuId: 1 })), ...Array.from({ length: 4 }, () => soru({ konuId: 2 }))];
    const yalniz2 = rastgeleDoldur(havuz, [], [{ konuId: 2, adet: 4 }], { haricSonN: 0 });
    expect(yalniz2.every((id) => havuz.find((s) => s.id === id)!.konuId === 2)).toBe(true);
    expect(rastgeleDoldur(havuz, [], [{ konuId: null, adet: 8 }], { haricSonN: 0 })).toHaveLength(8);
  });

  it("son N sınavda kullanılanları atlar", () => {
    const yeni = soru({ sonKullanimSirasi: 1 });
    const onceki = soru({ sonKullanimSirasi: 2 });
    const eski = soru({ sonKullanimSirasi: 3 });
    const hic = soru();
    const sonuc = rastgeleDoldur([yeni, onceki, eski, hic], [], [{ konuId: 1, adet: 2 }], { haricSonN: 2 });
    expect(sonuc.sort()).toEqual([eski.id, hic.id].sort());
  });

  it("haricSonN=0 hepsini kullanır", () => {
    const havuz = [soru({ sonKullanimSirasi: 1 }), soru({ sonKullanimSirasi: 2 })];
    expect(rastgeleDoldur(havuz, [], [{ konuId: 1, adet: 2 }], { haricSonN: 0 })).toHaveLength(2);
  });

  it("grup bütün olarak alınır ya da hiç alınmaz", () => {
    const grup = [0, 1, 2].map((i) => soru({ grupId: 7, grupSira: i }));
    const tekler = [soru(), soru()];
    const sonuc = rastgeleDoldur([...grup, ...tekler], [], [{ konuId: 1, adet: 2 }], { haricSonN: 0 });
    expect(sonuc.sort()).toEqual(tekler.map((s) => s.id).sort());
    const tam = rastgeleDoldur([...grup, ...tekler], [], [{ konuId: 1, adet: 5 }], { haricSonN: 0 });
    expect(tam).toHaveLength(5);
    const grupIdleri = grup.map((s) => s.id);
    expect(tam.filter((id) => grupIdleri.includes(id))).toEqual(grupIdleri);
  });

  it("seçili bir grup üyesi varsa grubun geri kalanı eklenmez", () => {
    const grup = [0, 1].map((i) => soru({ grupId: 9, grupSira: i }));
    const tek = soru();
    const sonuc = rastgeleDoldur([...grup, tek], [grup[0].id], [{ konuId: 1, adet: 1 }], { haricSonN: 0 });
    expect(sonuc).toEqual([grup[0].id, tek.id]);
  });

  it("yetersiz soruda YetersizSoruHatasi", () => {
    const havuz5 = Array.from({ length: 5 }, () => soru());
    let hata: unknown;
    try {
      rastgeleDoldur(havuz5, [], [{ konuId: 1, adet: 9 }], { haricSonN: 0 });
    } catch (e) {
      hata = e;
    }
    expect(hata).toBeInstanceOf(YetersizSoruHatasi);
    expect(hata).toMatchObject({ konuId: 1, istenen: 9, uygun: 5 });
  });

  it("çözüm varsa gruplarla tam sayıya ulaşır (2+2+3 gruptan 5)", () => {
    const g = (grupId: number, n: number) => Array.from({ length: n }, (_, i) => soru({ grupId, grupSira: i }));
    const havuz = [...g(21, 2), ...g(22, 2), ...g(23, 3)];
    for (let i = 0; i < 20; i++) {
      expect(rastgeleDoldur(havuz, [], [{ konuId: 1, adet: 5 }], { haricSonN: 0 })).toHaveLength(5);
    }
  });

  it("adet 0 hiçbir şey eklemez", () => {
    const havuz = [soru()];
    expect(rastgeleDoldur(havuz, [], [{ konuId: 1, adet: 0 }], { haricSonN: 0 })).toEqual([]);
  });
});
