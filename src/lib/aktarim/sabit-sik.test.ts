// Konuma bağlı şıklar ("Yukarıdakilerin hepsi", "A ve C") kitapçıkta yerinde kalmalı.
import { describe, expect, it } from "vitest";
import { onizSoruYap, sikSabitliginiUygula } from "./soru-aktarim-onizleme";
import { onizdenSoruGirdisi } from "./kayda-cevir";

const soru = (secenekler: string[]) => onizSoruYap({ no: 1, kok: "Kök", kokHtml: null, secenekler, dogruIndex: 0 });

describe("konuma bağlı şık tespiti", () => {
  it.each([
    [["x", "y", "z", "t", "Yukarıdakilerin hepsi"]],
    [["x", "y", "z", "t", "Yukarıdakilerden hiçbiri"]],
    [["x", "y", "z", "Hiçbiri", "Tümü"]],
    [["x", "y", "z", "A ve C", "B ve D"]],
    [["x", "y", "z", "A, B ve C", "t"]],
  ])("sabit: %j", (secenekler) => {
    expect(soru(secenekler).siklariSabit).toBe(true);
  });

  it.each([
    [["Kemik", "Kıkırdak", "Tendon", "Deri", "Kas"]],
    [["Yalnız I", "I ve II", "II ve III", "I ve III", "I, II ve III"]],
    [["Hepatit", "Hemoglobin", "Alanin", "Glisin", "Prolin"]],
  ])("karıştırılabilir: %j", (secenekler) => {
    expect(soru(secenekler).siklariSabit).toBe(false);
  });

  it("hoca değiştirebilir ve kayda yansır", () => {
    const s = soru(["x", "y", "z", "t", "Yukarıdakilerin hepsi"]);
    expect(onizdenSoruGirdisi(s, 1, null, true).siklariKaristirma).toBe(false);
    const acik = sikSabitliginiUygula(s, false);
    expect(acik.siklariSabit).toBe(false);
    expect(onizdenSoruGirdisi(acik, 1, null, true).siklariKaristirma).toBe(true);
    expect(onizdenSoruGirdisi(soru(["a", "b", "c", "d", "e"]), 1, null, true).siklariKaristirma).toBe(true);
  });
});
