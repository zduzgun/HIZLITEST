import { describe, expect, it } from "vitest";
import { bosMu, duzMetin } from "./html-metin";

describe("bosMu", () => {
  it("boş, yalnız boşluk ya da &nbsp; içeren HTML boştur", () => {
    expect(bosMu("")).toBe(true);
    expect(bosMu("<p></p>")).toBe(true);
    expect(bosMu("<p> &nbsp; </p><p><br></p>")).toBe(true);
  });
  it("metin varsa boş değildir", () => {
    expect(bosMu("<p>Femur</p>")).toBe(false);
  });
  it("yalnız resim ya da tablo içeren HTML boş değildir", () => {
    expect(bosMu('<p><img src="data:image/png;base64,AA=="></p>')).toBe(false);
    expect(bosMu("<table><tr><td></td></tr></table>")).toBe(false);
  });
});

describe("duzMetin", () => {
  it("etiketleri boşluğa çevirir ve boşlukları tekleştirir", () => {
    expect(duzMetin("<p>Femur<strong>un</strong></p>\n<p>  başı</p>")).toBe("Femur un başı");
  });
});
