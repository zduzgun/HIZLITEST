// Paketleme betiklerinin sözleşmeleri.
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

for (const yol of ["scripts/tasinabilir-paket.ps1", "scripts/msix-paket.ps1"]) {
  it(`${yol} UTF-8 BOM ile başlar (Windows PowerShell 5.1 Türkçe metni bozmasın)`, () => {
    const bayt = readFileSync(`${process.cwd()}/${yol}`);
    expect([...bayt.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
}
