// Basım HTML'ine gömülen Noto Sans (SIL OFL 1.1). Türkçe, Yunan harfleri ve µ dahil.
// Dosyalar Vite ?inline ile data URL olarak gelir; basım penceresi ağa çıkmadan yazı tipini bulur.
import latin400 from "@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2?inline";
import latin400i from "@fontsource/noto-sans/files/noto-sans-latin-400-italic.woff2?inline";
import latin700 from "@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff2?inline";
import latin700i from "@fontsource/noto-sans/files/noto-sans-latin-700-italic.woff2?inline";
import latinExt400 from "@fontsource/noto-sans/files/noto-sans-latin-ext-400-normal.woff2?inline";
import latinExt400i from "@fontsource/noto-sans/files/noto-sans-latin-ext-400-italic.woff2?inline";
import latinExt700 from "@fontsource/noto-sans/files/noto-sans-latin-ext-700-normal.woff2?inline";
import latinExt700i from "@fontsource/noto-sans/files/noto-sans-latin-ext-700-italic.woff2?inline";
import greek400 from "@fontsource/noto-sans/files/noto-sans-greek-400-normal.woff2?inline";
import greek400i from "@fontsource/noto-sans/files/noto-sans-greek-400-italic.woff2?inline";
import greek700 from "@fontsource/noto-sans/files/noto-sans-greek-700-normal.woff2?inline";
import greek700i from "@fontsource/noto-sans/files/noto-sans-greek-700-italic.woff2?inline";

// Aralıklar @fontsource/noto-sans index.css'ten alındı.
const ARALIK = {
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  latinExt:
    "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
  greek: "U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF",
};

const YUZLER: [string, number, "normal" | "italic", keyof typeof ARALIK][] = [
  [latin400, 400, "normal", "latin"],
  [latin400i, 400, "italic", "latin"],
  [latin700, 700, "normal", "latin"],
  [latin700i, 700, "italic", "latin"],
  [latinExt400, 400, "normal", "latinExt"],
  [latinExt400i, 400, "italic", "latinExt"],
  [latinExt700, 700, "normal", "latinExt"],
  [latinExt700i, 700, "italic", "latinExt"],
  [greek400, 400, "normal", "greek"],
  [greek400i, 400, "italic", "greek"],
  [greek700, 700, "normal", "greek"],
  [greek700i, 700, "italic", "greek"],
];

export function fontFaceCss(): string {
  return YUZLER.map(
    ([url, agirlik, stil, aralik]) =>
      `@font-face{font-family:'Noto Sans';font-style:${stil};font-weight:${agirlik};src:url(${url}) format('woff2');unicode-range:${ARALIK[aralik]};}`,
  ).join("\n");
}
