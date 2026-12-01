import { expect, it } from "vitest";
import { fontFaceCss } from "./yazi-tipi";

it("yazı tipleri data URL olarak gömülü (dosya yolu değil)", () => {
  const urller = [...fontFaceCss().matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]);
  expect(urller).toHaveLength(12);
  for (const u of urller) expect(u.startsWith("data:font/woff2;base64,")).toBe(true);
});
