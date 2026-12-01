// Taşınabilir paket betiğinin sözleşmeleri.
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

it("paket betiği UTF-8 BOM ile başlar (Windows PowerShell 5.1 Türkçe metni bozmasın)", () => {
  // BOM yoksa Windows PowerShell 5.1 betiği ANSI okur; tasinabilir.txt'ye "taÅŸÄ±nabilir" yazılır.
  const bayt = readFileSync(`${process.cwd()}/scripts/tasinabilir-paket.ps1`);
  expect([...bayt.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
});
