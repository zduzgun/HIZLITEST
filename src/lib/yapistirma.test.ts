import { describe, expect, it } from "vitest";
import { disResimVar, yapistirilacakResim } from "./yapistirma";

const resim = new File([new Uint8Array([1])], "a.png", { type: "image/png" });
const metin = new File([new Uint8Array([1])], "a.txt", { type: "text/plain" });

describe("yapistirilacakResim", () => {
  it("yalnız resim varsa resmi döndürür", () => {
    expect(yapistirilacakResim({ files: [resim], types: ["Files"] })).toBe(resim);
  });
  it("panoda HTML de varsa (Excel/Word tablosu) resmi almaz, metin yapıştırılsın", () => {
    expect(yapistirilacakResim({ files: [resim], types: ["text/html", "text/plain", "Files"] })).toBeNull();
  });
  it("resim dışı dosyada null", () => {
    expect(yapistirilacakResim({ files: [metin], types: ["Files"] })).toBeNull();
  });
});

describe("disResimVar", () => {
  it("file, http ve kaynaksız resmi yakalar", () => {
    expect(disResimVar('<p>a</p><img src="file:///C:/x.png">')).toBe(true);
    expect(disResimVar('<img src="https://x/y.png">')).toBe(true);
    expect(disResimVar("<img>")).toBe(true);
  });
  it("gömülü resim ve resimsiz metin sorun değil", () => {
    expect(disResimVar('<img src="data:image/png;base64,AA==">')).toBe(false);
    expect(disResimVar("<p>resim yok</p>")).toBe(false);
  });
});
