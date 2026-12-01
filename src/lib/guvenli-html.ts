// Soru içeriğini basıma ve ekrana koymadan önce temizler: yalnız biçim, liste, tablo ve
// gömülü (data:image) resimler kalır. Betik, olay öznitelikleri, stil ve dış kaynaklar atılır.
import DOMPurify from "dompurify";

const IZINLI_ETIKETLER = [
  "p", "br", "strong", "b", "em", "i", "u", "sub", "sup", "span",
  "table", "thead", "tbody", "tr", "td", "th", "img", "ul", "ol", "li",
];
const IZINLI_OZNITELIKLER = ["src", "alt", "colspan", "rowspan"];

let kancaKuruldu = false;

function kancayiKur() {
  if (kancaKuruldu) return;
  DOMPurify.addHook("uponSanitizeAttribute", (dugum, veri) => {
    if (dugum.nodeName === "IMG" && veri.attrName === "src" && !veri.attrValue.startsWith("data:image/")) {
      veri.keepAttr = false;
    }
  });
  kancaKuruldu = true;
}

export function guvenliHtml(html: string): string {
  kancayiKur();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: IZINLI_ETIKETLER,
    ALLOWED_ATTR: IZINLI_OZNITELIKLER,
    ALLOW_DATA_ATTR: false,
  });
}

export function kacisla(metin: string): string {
  return metin
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
