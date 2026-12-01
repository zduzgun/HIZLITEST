import { anahtarBasligiMi, inlineSiklar, soruNo } from "./soru-parse";
import { secenekIsareti, soruAdayi } from "./soru-aday-tanima";
import { type BelgeParcasi } from "./soru-belge-yapisi";

export interface AyriBelgeBolumu { tur: "kapak" | "ek"; html: string; blokSayisi: number }

export function ayriBolum(tur: AyriBelgeBolumu["tur"], parts: BelgeParcasi[]): AyriBelgeBolumu {
  return { tur, blokSayisi: parts.length,
    html: parts.map(p => p.tip === "tablo" ? p.html : `<p>${p.html}</p>`).join("\n") };
}

function kapakTablosu(p: BelgeParcasi): boolean {
  return p.tip === "tablo" && !p.engeller.length && !p.gorseller.length
    && (/(?:öğrenci(?:nin)?\s*(?:adı|soyadı|no|numara)|ad[ıi]\s*(?:ve\s*)?soyad[ıi])/i.test(p.metin)
      || (/(?:ders|disiplin|bölüm)/i.test(p.metin) && /soru\s*(?:say|numara|dağılım)/i.test(p.metin)));
}

// A cover needs both administrative metadata and an exam heading. Its last
// metadata table must meet the first evidenced question directly, so an
// unknown/incomplete numbered stem after the cover cannot disappear.
export function kapakSonu(parts: BelgeParcasi[]): number {
  const first = parts.findIndex((_p, i) => {
    const q = soruAdayi(parts, i, false, 0);
    return q && !q.belirsiz;
  });
  if (first < 1 || !kapakTablosu(parts[first - 1])) return 0;
  const prefix = parts.slice(0, first);
  if (!prefix.some(p => /(?:sınav(?:ı|\b)|fakültesi|üniversitesi)/.test(p.metin.toLocaleLowerCase("tr-TR")))) return 0;
  if (prefix.some(p => p.engeller.length || p.metin.includes("?") || secenekIsareti(p.metin)
    || inlineSiklar(p.metin) || anahtarBasligiMi(p.metin))) return 0;
  return first;
}

export function bildirilenSoruSayisi(parts: BelgeParcasi[]): number | null {
  const counts = parts.flatMap(p => {
    const match = p.metin.match(/\bsınav\s+(?:toplam\s+)?(\d{1,3})\s+sorudan\s+oluşmaktadır\b/i);
    return match ? [Number(match[1])] : [];
  });
  return counts.length && counts.every(n => n === counts[0]) ? counts[0] : null;
}

function basvuruBasligi(text: string): boolean {
  return /^(?:standard normal probabilities|(?:standard |normal |t |chi[- ]square )?distribution tables?|(?:standart |normal |t |ki[- ]kare )?(?:dağılım|olasılık|kritik değer) tablolar[ıi]|(?:standart |normal |t |ki[- ]kare )?(?:dağılım|olasılık|kritik değer) tablosu)[.:]*$/i.test(text.trim());
}

// Never hide arbitrary text or lost/unsupported media. An unnamed image can
// precede a reference caption only when the cover's declared question count
// has been matched exactly. All separated content remains visible in preview.
export function sonEkMi(parts: BelgeParcasi[], sayimDogrulandi: boolean): boolean {
  return parts.length > 0 && (basvuruBasligi(parts[0].metin) || sayimDogrulandi)
    && parts.some(p => basvuruBasligi(p.metin)) && parts.some(p => p.gorseller.length || p.tip === "tablo")
    && parts.every(p => !p.engeller.length && !p.sahip && !soruNo(p.metin) && !secenekIsareti(p.metin)
      && (basvuruBasligi(p.metin) || (!p.metin && p.gorseller.length > 0)
        || (p.tip === "tablo" && !p.gorseller.length)));
}

