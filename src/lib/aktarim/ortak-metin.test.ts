// HIZLITEST uyarlaması: ortak metin (vaka/şekil) aralığı soruya grup bilgisi olarak taşınır.
import { describe, expect, it } from "vitest";
import { ortakSoruAraligi } from "./soru-parse";
import { soruAyristirHtml } from "./soru-parse-html";
import { onizSoruYap } from "./soru-aktarim-onizleme";

const sik = (on: string) => ["A", "B", "C", "D", "E"].map((h) => `<p>${h}) ${on}${h}</p>`).join("");

describe("ortak metin aralığı", () => {
  it.each([
    "5-7. soruları aşağıdaki metne göre yanıtlayınız.",
    "5-7. soruları aşağıdaki metne göre cevaplayınız.",
    "5 - 7 numaralı soruları aşağıdaki bilgiye göre cevaplandırınız.",
  ])("yönerge tanınır: %s", (satir) => {
    expect(ortakSoruAraligi(satir)).toEqual({ ilk: 5, son: 7 });
  });

  it("vaka metni yönergeyle aynı satırdaysa kaybolmaz", () => {
    const html = "<p>Sorular 2-3: 45 yaşında erkek hasta göğüs ağrısı ile başvuruyor.</p>" +
      "<p>2. Soru iki nedir?</p>" + sik("a") + "<p>3. Soru üç nedir?</p>" + sik("b");
    const r = soruAyristirHtml(html).sorular.map((s) => onizSoruYap(s));
    expect(r.map((s) => s.no)).toEqual([2, 3]);
    for (const s of r) {
      expect(s.ortak?.html).toContain("45 yaşında erkek hasta");
      expect(s.ortak?.html).not.toMatch(/Sorular 2-3/);
      expect(s.ortaksizKokHtml).not.toContain("45 yaşında");
    }
  });

  it("yalnız yönerge olup vaka metni yoksa grup bilgisi verilmez, kök korunur", () => {
    const html = "<p>Sorular 2-3:</p><p>2. Soru iki nedir?</p>" + sik("a") + "<p>3. Soru üç nedir?</p>" + sik("b");
    const r = soruAyristirHtml(html).sorular.map((s) => onizSoruYap(s));
    expect(r[0].ortak).toBeUndefined();
    expect(r[0].kokHtml ?? r[0].kok).toContain("Soru iki nedir?");
  });

  it("grup bilgisi ve ortak metinsiz kök üretilir", () => {
    const html =
      "<p>4. Bağımsız soru?</p>" + sik("x") +
      "<p>5-7. soruları aşağıdaki metne göre yanıtlayınız.</p><p>Vaka: 45 yaşında hasta, alt çenede ağrı.</p>" +
      "<p>5. Birinci vaka sorusu?</p>" + sik("a") +
      "<p>6. İkinci vaka sorusu?</p>" + sik("b") +
      "<p>7. Üçüncü vaka sorusu?</p>" + sik("c");
    const r = soruAyristirHtml(html).sorular.map((s) => onizSoruYap(s));
    expect(r.map((s) => s.no)).toEqual([4, 5, 6, 7]);
    expect(r[0].ortak).toBeUndefined();
    expect(r[0].ortaksizKokHtml).toBeUndefined();
    for (const s of r.slice(1)) {
      expect(s.ortak).toMatchObject({ ilk: 5, son: 7 });
      expect(s.ortak!.html).toContain("Vaka: 45 yaşında hasta");
      expect(s.ortak!.html).not.toContain("soruları aşağıdaki");
      expect(s.ortaksizKokHtml).toBeDefined();
      expect(s.ortaksizKokHtml).not.toContain("Vaka:");
      expect(s.kokHtml ?? s.kok).toContain("Vaka:"); // geriye uyum: grupsuz aktarımda kök ortak metni taşır
    }
    expect(r[1].ortaksizKokHtml).toContain("Birinci vaka sorusu");
  });
});
