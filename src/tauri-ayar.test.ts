// Tauri yapılandırma sözleşmeleri.
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const ayar = JSON.parse(readFileSync(`${process.cwd()}/src-tauri/tauri.conf.json`, "utf8"));

it("pencere yerel dosya bırakma yakalayıcısını kapatır (HTML sürükle-bırak çalışsın)", () => {
  // Tauri 2'de varsayılan açık; Windows'ta dosya bırakmayı HTML'den önce yutar.
  expect(ayar.app.windows[0].dragDropEnabled).toBe(false);
});
