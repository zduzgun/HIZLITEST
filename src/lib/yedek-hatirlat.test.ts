import { describe, expect, it } from "vitest";
import { yedekHatirlatmasiGerekir } from "./yedek-hatirlat";

// Zamanlar SQLite datetime('now') biçiminde ve UTC.
const simdi = new Date("2026-12-20T10:00:00Z");
const gunOnce = (g: number) => new Date(simdi.getTime() - g * 86_400_000).toISOString().slice(0, 19).replace("T", " ");

describe("yedekHatirlatmasiGerekir", () => {
  it("havuzda soru yoksa hatırlatmaz", () => {
    expect(yedekHatirlatmasiGerekir({ sonYedek: null, soruSayisi: 0, enEskiSoru: null }, simdi)).toBe(false);
  });
  it("hiç yedek yok, sorular 14 günden yeni: hatırlatmaz", () => {
    expect(yedekHatirlatmasiGerekir({ sonYedek: null, soruSayisi: 5, enEskiSoru: gunOnce(3) }, simdi)).toBe(false);
  });
  it("hiç yedek yok, en eski soru 14 günden eski: hatırlatır", () => {
    expect(yedekHatirlatmasiGerekir({ sonYedek: null, soruSayisi: 5, enEskiSoru: gunOnce(15) }, simdi)).toBe(true);
  });
  it("son yedek 13 gün önce: hatırlatmaz; 15 gün önce: hatırlatır", () => {
    expect(yedekHatirlatmasiGerekir({ sonYedek: gunOnce(13), soruSayisi: 5, enEskiSoru: gunOnce(100) }, simdi)).toBe(false);
    expect(yedekHatirlatmasiGerekir({ sonYedek: gunOnce(15), soruSayisi: 5, enEskiSoru: gunOnce(100) }, simdi)).toBe(true);
  });
  it("gün sayısı ayarlanabilir", () => {
    expect(yedekHatirlatmasiGerekir({ sonYedek: gunOnce(8), soruSayisi: 1, enEskiSoru: gunOnce(30) }, simdi, 7)).toBe(true);
  });
  it("okunamayan zaman hatırlatmayı tetikler (güvenli taraf)", () => {
    expect(yedekHatirlatmasiGerekir({ sonYedek: "bozuk", soruSayisi: 1, enEskiSoru: gunOnce(30) }, simdi)).toBe(true);
  });
});
