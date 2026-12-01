import { anahtarBasligiMi, inlineSiklar, soruNo } from "./soru-parse";
import { tabloSecenekleri, type BelgeParcasi } from "./soru-belge-yapisi";

// Multiple consecutive numeric conditions in one paragraph remain together
// inside the unfinished stem. Separate numbered paragraphs stay ambiguous.
export function satirIciOnculler(text: string): boolean {
  if (text.includes("?") || inlineSiklar(text)) return false;
  const labels = [...text.matchAll(/(?:^|\s)(\d{1,2})\s*[).:-]\s*(?=\S)/g)];
  return labels.length >= 3 && labels[0].index === 0 && Number(labels[0][1]) === 1
    && labels.every((m, i) => Number(m[1]) === i + 1);
}

export function sayfaBasligiMi(p: BelgeParcasi): boolean {
  return (p.tip === "baslik" && /(?:kitapç[ıi]k|s[ıi]nav).*sayfa\s*\d+(?:\s*\/\s*\d+)?$/i.test(p.metin))
    || /^(?:sayfa\s*\d+(?:\s*\/\s*\d+)?|\d+\s*\/\s*\d+)$/i.test(p.metin)
    || /^s[ıi]nav\s+(?:bitmi[şs]tir|sona\s+ermi[şs]tir)\b/i.test(p.metin);
}
export function secenekIsareti(metin: string): { idx: number; metin: string } | null {
  const m = metin.match(/^\(?\s*([A-Fa-f])\s*[).:\-]\s*([\s\S]*)$/);
  return m ? { idx: m[1].toUpperCase().charCodeAt(0) - 65, metin: m[2].trim() } : null;
}
// Boundaries are evaluated before accumulation; cover numbers never establish
// a high-water mark that could suppress the first real question.
export function soruAdayi(parts: BelgeParcasi[], index: number, started: boolean, previousOptions: number, activeQuestion = false) {
  const p = parts[index];
  if (p.tip === "tablo") return null;
  if (activeQuestion && previousOptions === 0 && satirIciOnculler(p.metin)) return null;
  const q = soruNo(p.metin);
  if (!q) return null;
  if (p.liste && !p.liste.altListe && !p.metin.includes("?") && !inlineSiklar(q.kok) && !/^soru\s*\d+/i.test(p.metin)) return null;
  const segment = [q.kok];
  let choices = inlineSiklar(q.kok)?.opts.length ?? 0;
  for (let i = index + 1; i < parts.length; i++) {
    const next = parts[i];
    if (tabloSecenekleri(next)) { choices += 5; break; }
    if (next.liste?.belirsizNumara && next.liste.sayi === 5 && !p.liste) { choices += 5; break; }
    if ((soruNo(next.metin) && !satirIciOnculler(next.metin)) || anahtarBasligiMi(next.metin)) break;
    if (secenekIsareti(next.metin)) choices++;
    else if (sayfaBasligiMi(next)) continue;
    else if (next.tip === "metin" && choices === 0) segment.push(next.metin);
  }
  const clear = choices > 0 || segment.some((t) => t.includes("?")) || /^soru\s*\d+/i.test(p.metin);
  // Only concrete cover instructions may disappear. An unknown numbered
  // sentence can be the beginning of a stem with numbered conditions.
  const cover = !started && previousOptions === 0 && !clear
    && (/^(?:(?:ad[ıi]n[ıi]z[ıi]|soyad[ıi]n[ıi]z[ıi]|öğrenci\s+numaran[ıi]z[ıi]).*(?:yaz[ıi]n|doldurun)|süreyi\s+kontrol\s+edin)[.!]*$/i.test(q.kok)
      || /^(?:soru kitapçığındaki soruların dağılımı aşağıdadır|bu kitapçıktaki soruların cevapları, kitapçıkla birlikte verilen cevap kâğıdında|soru kitapçığındaki her sorunun yalnızca bir doğru cevabı vardır|bu sınav için verilen cevaplama süresi \d+ dakikadır|soru kitapçıklarının sayfalarındaki boş yerleri müsvedde|cevapların cevap kâğıdına işaretlenmiş olması gerekir|soru kitapçığınızı alır almaz, sayfaların eksik olup olmadığını|sınavda cep telefonu bulundurmak kesinlikle yasaktır)[\s\S]*$/i.test(q.kok));
  if (cover) return null;
  return { ...q, belirsiz: !clear };
}
