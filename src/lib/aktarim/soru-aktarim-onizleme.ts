import { kokMetniniHtmlYap, type AyristirilmisSoru } from "./soru-parse";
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

export function koktenSiklariAyir(kok: string): { kok: string; secenekler: string[] } | null {
  const satirlar = kok.split("\n").map((x) => x.trim()).filter(Boolean);
  if (satirlar.length < 6) return null;
  return {
    kok: satirlar.slice(0, -5).join("\n"),
    secenekler: satirlar.slice(-5),
  };
}

export function kayipIcerikEngeliMi(engel: string): boolean {
  return /görsel|resim|tablo|desteklenmeyen|zengin/i.test(engel);
}

function metinDuzenlemesiyleCozulmeyenEngelMi(engel: string): boolean {
  return kayipIcerikEngeliMi(engel) || /tekrarlı veya geriye dönüyor/i.test(engel);
}

export function onizSoruyuDuzenle(
  s: OnizSoru,
  girdi: { kok: string; secenekler: string[]; dogruIndex: number; kayipIcerikKabulEdildi?: boolean }
): OnizSoru {
  const kok = girdi.kok.trim();
  const secenekler = girdi.secenekler.map((x) => x.trim());
  const dogruGecerli = Number.isInteger(girdi.dogruIndex) && girdi.dogruIndex >= 0 && girdi.dogruIndex < 5;
  const dogruIndex = dogruGecerli
    ? girdi.dogruIndex
    : s.dogruIndex !== null && s.dogruIndex >= 0 && s.dogruIndex < 5
      ? s.dogruIndex
      : 0;
  const eksikler: string[] = [];
  if (!kok) eksikler.push("Soru kökü boş veya sınırı belirsiz.");
  if (secenekler.length !== 4 && secenekler.length !== 5) eksikler.push(`${secenekler.length} şık bulundu (4 ya da 5 olmalı).`);
  else if (secenekler.some((x) => !x)) eksikler.push("Boş seçenek içeriği var.");

  for (const engel of s.aktarimEngelleri) {
    if (girdi.kayipIcerikKabulEdildi && kayipIcerikEngeliMi(engel)) continue;
    if (metinDuzenlemesiyleCozulmeyenEngelMi(engel) && !eksikler.includes(engel)) {
      eksikler.push(engel);
    }
  }

  let kokHtml: string | null = s.kokHtml;
  if (!s.tabloVar && s.gorselSayisi === 0) {
    kokHtml = kok.includes("\n") ? kokMetniniHtmlYap(kok) : null;
  } else if (kok !== s.kok.trim() && s.kokHtml) {
    const zenginBloklar = s.kokHtml.match(/<table[\s\S]*?<\/table>|<img\b[^>]*>/gi) ?? [];
    kokHtml = [kokMetniniHtmlYap(kok), ...zenginBloklar].filter(Boolean).join("\n");
  }

  const bicimNotlari = [...s.bicimNotlari];
  if (!eksikler.length) {
    const not = "Önizlemede düzenlenerek kabul edildi.";
    if (!bicimNotlari.includes(not)) bicimNotlari.push(not);
    if (girdi.kayipIcerikKabulEdildi && s.aktarimEngelleri.some(kayipIcerikEngeliMi)) {
      const kayipNotu = "Kayıp/desteklenmeyen zengin içerik kullanıcı onayıyla metin olarak kabul edildi.";
      if (!bicimNotlari.includes(kayipNotu)) bicimNotlari.push(kayipNotu);
    }
  }

  return {
    ...s,
    kok,
    kokHtml,
    secenekler,
    dogruIndex,
    dogruKaynak: "kullanici",
    uyari: eksikler.length ? eksikler.join(" ") : undefined,
    aktarimEngelleri: eksikler,
    bicimNotlari,
  };
}
