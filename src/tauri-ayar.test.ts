// Tauri yapılandırma sözleşmeleri.
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const ayar = JSON.parse(readFileSync(`${process.cwd()}/src-tauri/tauri.conf.json`, "utf8"));

it("kurulum: yalnız NSIS, yönetici izni istemez, Türkçe", () => {
  expect(ayar.bundle.targets).toEqual(["nsis"]); // MSI yönetici izni ister
  expect(ayar.bundle.windows.nsis.installMode).toBe("currentUser");
  expect(ayar.bundle.windows.nsis.languages).toEqual(["Turkish"]);
  expect(ayar.bundle.windows.webviewInstallMode.type).toBe("embedBootstrapper");
  expect(ayar.bundle.shortDescription).toMatch(/sınav/i);
});

it("pencere yerel dosya bırakma yakalayıcısını kapatır (HTML sürükle-bırak çalışsın)", () => {
  // Tauri 2'de varsayılan açık; Windows'ta dosya bırakmayı HTML'den önce yutar.
  expect(ayar.app.windows[0].dragDropEnabled).toBe(false);
});
