import assert from "node:assert/strict";
import { test } from "vitest";
import { onizSoruYap, aktarilabilirSoru, dogruSeciminiUygula, koktenSiklariAyir, onizSoruyuDuzenle } from "./soru-aktarim-onizleme";

const soru = () => ({ no: 1, kok: "Örnek", kokHtml: null, gorseller: [],
  secenekler: ["a", "b", "c", "d", "e"], dogruIndex: null });

test("anahtarsız beş seçenek kurum varsayılanı A ile aktarılabilir", () => {
  const s = onizSoruYap(soru());
  assert.equal(s.dogruIndex, 0);
  assert.equal(s.dogruKaynak, "varsayilan");
  assert.match(s.uyari!, /varsayılan A/);
  assert.equal(aktarilabilirSoru(s), true);
});
test("açık D anahtarı ve kaynağı korunur", () => {
  const s = onizSoruYap({ ...soru(), dogruIndex: 3 });
  assert.equal(s.dogruIndex, 3);
  assert.equal(s.dogruKaynak, "anahtar");
  assert.equal(aktarilabilirSoru(s), true);
});
test("kayıp görsel beş seçenek ve varsayılan A olsa da aktarılmaz", () => {
  const s = onizSoruYap({ ...soru(), aktarimEngelleri: ["Resim kaynaktan alınamadı."] });
  assert.equal(s.dogruIndex, 0);
  assert.equal(aktarilabilirSoru(s), false);
});
test("elle cevap seçimi içerik engelini silmez", () => {
  const s = onizSoruYap({ ...soru(), aktarimEngelleri: ["Resim kaynaktan alınamadı."] });
  const corrected = dogruSeciminiUygula(s, 2);
  assert.deepEqual(corrected.aktarimEngelleri, s.aktarimEngelleri);
  assert.equal(corrected.dogruIndex, 2);
  assert.equal(corrected.dogruKaynak, "kullanici");
  assert.equal(aktarilabilirSoru(corrected), false);
});
test("eksik/fazla/boş seçenek ve geçersiz cevap aktarım sınırında engellenir", () => {
  for (const secenekler of [["a"], ["a", "b", "c", "d", "e", "f"], ["a", "b", " ", "d", "e"]]) {
    assert.equal(aktarilabilirSoru(onizSoruYap({ ...soru(), secenekler, dogruIndex: 0 })), false);
  }
  for (const dogruIndex of [-1, 5, 1.5, NaN]) {
    assert.equal(aktarilabilirSoru(onizSoruYap({ ...soru(), dogruIndex })), false);
  }
  const s = onizSoruYap(soru());
  for (const index of [-1, 5, 1.5, NaN]) assert.equal(dogruSeciminiUygula(s, index), s);
});
test("normalleştirme notları engel değildir; diziler kopyalanır", () => {
  const source = { ...soru(), bicimNotlari: ["Etiket normalleştirildi."], aktarimEngelleri: [] };
  const s = onizSoruYap(source);
  assert.deepEqual(s.bicimNotlari, source.bicimNotlari);
  assert.notEqual(s.secenekler, source.secenekler);
  assert.notEqual(s.bicimNotlari, source.bicimNotlari);
  assert.notEqual(s.aktarimEngelleri, source.aktarimEngelleri);
  assert.equal(aktarilabilirSoru(s), true);
  assert.deepEqual(dogruSeciminiUygula(s, 4).bicimNotlari, source.bicimNotlari);
});
test("önizlemede engelli soru düzenlenip onaylandığında engeller kalkar ve soru hazır olur", () => {
  const engelli = onizSoruYap({
    no: 3,
    kok: "Soru kökü?\nBir\nİki\nÜç\nDört\nBeş",
    kokHtml: "<p>Soru kökü?</p><p>Bir</p>",
    gorseller: [],
    secenekler: [],
    dogruIndex: null,
    aktarimEngelleri: ["0 şık bulundu (5 olmalı)."],
  });
  assert.equal(aktarilabilirSoru(engelli), false);
  const ayrilan = koktenSiklariAyir(engelli.kok);
  assert.deepEqual(ayrilan, {
    kok: "Soru kökü?",
    secenekler: ["Bir", "İki", "Üç", "Dört", "Beş"],
  });
  const duzenlenen = onizSoruyuDuzenle(engelli, {
    kok: ayrilan!.kok,
    secenekler: ayrilan!.secenekler,
    dogruIndex: 1,
  });
  assert.equal(aktarilabilirSoru(duzenlenen), true);
  assert.equal(duzenlenen.kok, "Soru kökü?");
  assert.equal(duzenlenen.kokHtml, null);
  assert.deepEqual(duzenlenen.secenekler, ["Bir", "İki", "Üç", "Dört", "Beş"]);
  assert.equal(duzenlenen.dogruIndex, 1);
  assert.equal(duzenlenen.dogruKaynak, "kullanici");
  assert.deepEqual(duzenlenen.aktarimEngelleri, []);
  assert.ok(duzenlenen.bicimNotlari.some((n) => /Önizlemede düzenlenerek/.test(n)));
});
