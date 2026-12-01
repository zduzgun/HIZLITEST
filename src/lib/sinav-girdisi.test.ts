import { describe, expect, it } from "vitest";
import { sinavGirdisiHazirla } from "./sinav-girdisi";
import type { KapakAlanlari, Soru } from "./tipler";

const kapak: KapakAlanlari = {
  ustSatirlar: ["T.C.", "Diş Hekimliği Fakültesi"],
  sinavAdi: "",
  tarih: "",
  sureDakika: 60,
  yonergeler: ["Her soru 1 puandır."],
};

function soru(id: number, grupId: number | null = null, grupSira: number | null = null): Soru {
  return {
    id, dersId: 1, konuId: null, kokHtml: `<p>Soru ${id}</p>`, siklariKaristirma: id !== 3,
    secenekler: [{ html: "a", dogru: true }, { html: "b", dogru: false }, { html: "c", dogru: false }, { html: "d", dogru: false }],
    grupId, grupSira, grupOrtakHtml: grupId === null ? null : "<p>Vaka</p>", sonKullanimSirasi: null,
  };
}

describe("sinavGirdisiHazirla", () => {
  const girdi = sinavGirdisiHazirla({
    dersId: 4,
    sinavAdi: "  Ara Sınav  ",
    tarih: "2026-12-15",
    sureDakika: 75,
    varsayilanKapak: kapak,
    sikSayisi: 4,
    secilenSorular: [soru(1), soru(2, 7, 0), soru(3, 7, 1)],
    kitapcikSayisi: 2,
  });

  it("sınav adı kırpılır, kapak tarihi gün.ay.yıl olur, süre ve diğer kapak alanları korunur", () => {
    expect(girdi.ad).toBe("Ara Sınav");
    expect(girdi.tarih).toBe("2026-12-15");
    expect(girdi.sureDakika).toBe(75);
    expect(girdi.kapak).toEqual({ ...kapak, sinavAdi: "Ara Sınav", tarih: "15.12.2026", sureDakika: 75 });
    expect(girdi.dersId).toBe(4);
    expect(girdi.sikSayisi).toBe(4);
  });

  it("sorular evrak sorusuna çevrilir; grup kimliği grup anahtarı olur", () => {
    expect(girdi.sorular.map((s) => [s.kaynakSoruId, s.grupAnahtari, s.grupSira, s.siklariKaristirma])).toEqual([
      [1, null, null, true],
      [2, "g7", 0, true],
      [3, "g7", 1, false],
    ]);
    expect(girdi.sorular[1].grupOrtakHtml).toBe("<p>Vaka</p>");
  });

  it("istenen sayıda kitapçık A'dan başlayarak derlenir", () => {
    expect(girdi.kitapciklar.map((k) => k.harf)).toEqual(["A", "B"]);
    expect(girdi.kitapciklar.every((k) => k.ogeler.length === 3)).toBe(true);
  });
});
