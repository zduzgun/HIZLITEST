import { describe, expect, it } from "vitest";
import { hataMetni, kullanimEtiketi } from "./metinler";

describe("hataMetni", () => {
  it("Error nesnesinin iletisini döndürür", () => {
    expect(hataMetni(new Error("Ders bulunamadı"))).toBe("Ders bulunamadı");
  });
  it("Tauri komutlarının düz metin hatasını olduğu gibi döndürür", () => {
    expect(hataMetni("aynı adla bir ders zaten var")).toBe("aynı adla bir ders zaten var");
  });
  it("başka türleri metne çevirir", () => {
    expect(hataMetni(42)).toBe("42");
  });
});

describe("kullanimEtiketi", () => {
  it("hiç kullanılmamış soruya etiket yok", () => {
    expect(kullanimEtiketi(null)).toBeNull();
  });
  it("son sınavda kullanılan", () => {
    expect(kullanimEtiketi(1)).toBe("Son sınavda kullanıldı");
  });
  it("daha önceki sınavlarda kullanılan", () => {
    expect(kullanimEtiketi(3)).toBe("3 sınav önce kullanıldı");
  });
});
