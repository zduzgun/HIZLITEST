import type { AyristirilmisSoru } from "./soru-parse";
import type { HtmlSoru } from "./soru-parse-html";

type KaynakSoru = AyristirilmisSoru & Partial<Pick<HtmlSoru, "gorseller" | "aktarimEngelleri" | "bicimNotlari" | "ortak" | "ortaksizKokHtml">>;

export interface OnizSoru {
  no: number;
  kok: string;
  kokHtml: string | null;
  gorselSayisi: number;
  tabloVar: boolean;
  secenekler: string[];
  dogruIndex: number | null;
  dogruKaynak: "varsayilan" | "anahtar" | "kullanici" | null;
  uyari?: string;
  aktarimEngelleri: string[];
  bicimNotlari: string[];
  ortak?: { ilk: number; son: number; html: string };
  ortaksizKokHtml?: string;
  /** HIZLITEST: şıklar kitapçıkta yerinde kalsın ("Yukarıdakilerin hepsi", "A ve C" gibi). */
  siklariSabit: boolean;
}

/**
 * Başka şıkların yerine atıf yapan şık var mı? ("Yukarıdakilerin hepsi", "Hiçbiri", "A ve C").
 * "I ve II" gibi Roma rakamlı şıklar kökteki öncüllere atıf yapar; konuma bağlı değildir.
 */
export function konumaBagliSikVar(secenekler: string[]): boolean {
  return secenekler.some((metin) => {
    const kucuk = metin.toLocaleLowerCase("tr");
    return /yukarıdaki|aşağıdaki|\bhepsi\b|hiçbiri|hiç biri|\btümü\b/.test(kucuk)
      || /(?:^|[\s(])[A-E]\s*(?:,|ve|ile|veya)\s*[A-E](?=$|[\s,).])/.test(metin);
  });
}

export function sikSabitliginiUygula(s: OnizSoru, sabit: boolean): OnizSoru {
  return { ...s, siklariSabit: sabit };
}

export function onizSoruYap(s: KaynakSoru): OnizSoru {
  const sikSayisiGecerli = (n: number) => n === 4 || n === 5;
  const varsayilan = sikSayisiGecerli(s.secenekler.length) && s.dogruIndex === null;
  return {
    no: s.no, kok: s.kok, kokHtml: s.kokHtml ?? null,
    gorselSayisi: s.gorseller?.length ?? 0,
    tabloVar: !!s.kokHtml && /<table/i.test(s.kokHtml),
    secenekler: [...s.secenekler], dogruIndex: varsayilan ? 0 : s.dogruIndex,
    dogruKaynak: varsayilan ? "varsayilan" : s.dogruIndex === null ? null : "anahtar",
    uyari: varsayilan ? "Doğru şık algılanmadı, varsayılan A — kontrol edin" : s.uyari,
    aktarimEngelleri: [...(s.aktarimEngelleri ?? [])],
    bicimNotlari: [...(s.bicimNotlari ?? [])],
    ...(s.ortak ? { ortak: { ...s.ortak }, ortaksizKokHtml: s.ortaksizKokHtml } : {}),
    siklariSabit: konumaBagliSikVar(s.secenekler),
  };
}

export function aktarilabilirSoru(s: OnizSoru): boolean {
  return (s.secenekler.length === 4 || s.secenekler.length === 5) && s.secenekler.every(x => x.trim().length > 0)
    && s.dogruIndex !== null && Number.isInteger(s.dogruIndex)
    && s.dogruIndex >= 0 && s.dogruIndex < s.secenekler.length && s.aktarimEngelleri.length === 0;
}

export function dogruSeciminiUygula(s: OnizSoru, idx: number): OnizSoru {
  if (!Number.isInteger(idx) || idx < 0 || idx >= s.secenekler.length) return s;
  return { ...s, dogruIndex: idx, dogruKaynak: "kullanici", uyari: undefined };
}
