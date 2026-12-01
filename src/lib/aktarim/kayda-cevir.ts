// Önizlemedeki soruyu havuza yazılacak SoruGirdi'ye çevirir.
import { kacisHtml, kokMetniniHtmlYap } from "./soru-parse";
import type { OnizSoru } from "./soru-aktarim-onizleme";
import type { SoruGirdi } from "../tipler";

/** Ayrıştırıcının düz metindeki `^(x)` / `_(x)` işaretlerini (Word üst/alt simge) HTML'e geri çevirir. */
export function simgeliHtml(metin: string): string {
  return kacisHtml(metin)
    .replace(/\^\(([^()]*)\)/g, "<sup>$1</sup>")
    .replace(/_\(([^()]*)\)/g, "<sub>$1</sub>");
}

/**
 * `grupsuz`: soru tek başına kaydedilecekse true (kök ortak metni de taşır);
 * grup olarak saklanacaksa false (ortak metin grupta durur, kökten çıkarılır).
 */
export function onizdenSoruGirdisi(s: OnizSoru, dersId: number, konuId: number | null, grupsuz: boolean): SoruGirdi {
  const kokHtml = !grupsuz && s.ortaksizKokHtml ? s.ortaksizKokHtml : s.kokHtml ?? kokMetniniHtmlYap(s.kok);
  return {
    id: null,
    dersId,
    konuId,
    kokHtml,
    secenekler: s.secenekler.map((metin, i) => ({ html: `<p>${simgeliHtml(metin)}</p>`, dogru: i === s.dogruIndex })),
    siklariKaristirma: true,
    grupId: null,
    grupSira: null,
  };
}
