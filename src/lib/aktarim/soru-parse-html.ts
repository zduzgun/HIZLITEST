// Local structural parsing for DOCX and observable clipboard HTML.
import { HARFLER, anahtariCoz, anahtarBasligiMi, altMaddeMi, etiketsizSoruKokuMu, inlineSiklar, kapanisDilegiMi, metinKuyrukTemizle, ortakBaslikKalani, ortakSoruAraligi, siraAnahtarHarfleri, soruNo, topluAnahtarHarfi } from "./soru-parse";
import { kacisla } from "../guvenli-html";
import { belgeyiNormallestir, tabloSecenekleri, type BelgeParcasi } from "./soru-belge-yapisi";
import { etiketsizSecenekParcasiMi, sayfaBasligiMi, secenekIsareti, soruAdayi } from "./soru-aday-tanima";
import { ayriBolum, bildirilenSoruSayisi, kapakSonu, sonEkMi, type AyriBelgeBolumu } from "./soru-belge-sinirlari";

export interface HtmlSoru {
  no: number;
  /** HIZLITEST: ortak metin (vaka/şekil) aralığı; html yönerge satırını içermez. */
  ortak?: { ilk: number; son: number; html: string };
  /** HIZLITEST: ortak metin çıkarılmış kök (grup olarak saklanırsa kullanılır). */
  ortaksizKokHtml?: string;
  kok: string;
  kokHtml: string | null;
  gorseller: string[];
  secenekler: string[];
  dogruIndex: number | null;
  uyari?: string;
  aktarimEngelleri?: string[];
  bicimNotlari?: string[];
}
export interface HtmlAyristirmaSonucu {
  sorular: HtmlSoru[];
  anahtarVar: boolean;
  genelUyarilar: string[];
  ayriBolumler?: AyriBelgeBolumu[];
  ozet?: { atlananBlokSayisi: number; gorselSayisi: number; veriTablosuSayisi: number; duzen: string };
}
interface Birikim {
  no: number;
  sahip: Element | null;
  kok: BelgeParcasi[];
  opt: string[];
  engeller: string[];
  notlar: string[];
  ortak?: { ilk: number; son: number; parts: BelgeParcasi[] };
}
function unique(values: string[]) { return [...new Set(values)]; }
function numarayiAt(html: string): string {
  return html.replace(/^(\s*(?:<(?:strong|b|u|em|i)>\s*)*)(?:soru\s*)?\(?\s*\d+\s*(?:\.\)|[-\u2013]\)|[.)\-\u2013:/])?\s*/i, "$1")
    .replace(/^\s*(?:<(strong|b|u|em|i)>\s*<\/\1>\s*)+/gi, "");
}
function bagimsizSonParagrafMi(p: BelgeParcasi): boolean {
  return p.kaynak.tagName === "P" && !p.sahip && p.metin.length <= 120
    && !p.gorseller.length && !p.tabloSayisi && !p.engeller.length
    && !soruNo(p.metin) && !secenekIsareti(p.metin);
}
function siraAnahtarParcaMi(p: BelgeParcasi): string[] | null {
  if (p.kaynak.tagName !== "P" || p.sahip || p.metin.length > 120 || p.gorseller.length || p.tabloSayisi || p.engeller.length) return null;
  if (soruNo(p.metin)) return null;
  return siraAnahtarHarfleri(p.metin);
}
function parcalarHtml(parts: BelgeParcasi[]): string {
  return parts.map((p) => p.tip === "tablo" ? p.html : `<p>${p.html}</p>`).join("\n");
}
function bitir(b: Birikim, key: Map<number, string>, topluHarf: string | null): HtmlSoru {
  const kok = b.kok.filter((p) => p.tip !== "tablo").map((p) => p.metin).filter(Boolean).join("\n").trim();
  if (!kok) b.engeller.push("Soru kökü boş veya sınırı belirsiz.");
  if (b.opt.length !== 4 && b.opt.length !== 5) b.engeller.push(`${b.opt.length} şık bulundu (4 ya da 5 olmalı).`);
  if (b.opt.some((o) => !o.trim())) b.engeller.push("Boş seçenek içeriği var.");
  const rich = b.kok.some((p) => p.tabloSayisi || p.gorseller.length || /<(?:strong|b|u|em|i|sup|sub)>/.test(p.html) || altMaddeMi(p.metin)) || kok.includes("\n");
  const kokHtml = rich ? b.kok.map((p) => p.tip === "tablo" ? p.html : `<p>${p.html}</p>`).join("\n") : null;
  if (!key.has(b.no) && topluHarf) key.set(b.no, topluHarf);
  const letter = key.get(b.no);
  const index = letter ? HARFLER.indexOf(letter) : -1;
  const dogruIndex = index >= 0 && index < b.opt.length ? index : null;
  const blockers = unique(b.engeller);
  return { no: b.no, kok, kokHtml, gorseller: b.kok.flatMap((p) => p.gorseller),
    secenekler: b.opt.map(metinKuyrukTemizle), dogruIndex,
    uyari: blockers.length ? blockers.join(" ") : dogruIndex === null ? "Doğru şık anahtarda yok" : undefined,
    aktarimEngelleri: blockers, bicimNotlari: unique(b.notlar),
    ...ortakAlanlari(b) };
}

// HIZLITEST: ortak metin grubu. Başlık satırı atılır; aynı satırda vaka varsa o kalır.
// Vaka metni hiç yoksa grup bilgisi verilmez (kök olduğu gibi kullanılır).
function ortakAlanlari(b: Birikim): Pick<HtmlSoru, "ortak" | "ortaksizKokHtml"> {
  if (!b.ortak) return {};
  const [baslik, ...govde] = b.ortak.parts;
  const kalan = ortakBaslikKalani(baslik.metin);
  const html = [kalan ? `<p>${kacisla(kalan)}</p>` : "", parcalarHtml(govde)].filter(Boolean).join("\n");
  if (!html.replace(/<[^>]*>/g, "").trim() && !/<(img|table)\b/i.test(html)) return {};
  return {
    ortak: { ilk: b.ortak.ilk, son: b.ortak.son, html },
    ortaksizKokHtml: parcalarHtml(b.kok.filter((p) => !b.ortak!.parts.includes(p))),
  };
}

export function soruAyristirHtml(html: string, options: { wordNumaralariDogrulandi?: boolean } = {}): HtmlAyristirmaSonucu {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const parts = belgeyiNormallestir(doc.body);
  const keyAt = parts.findIndex((p) => anahtarBasligiMi(p.metin));
  const key = keyAt < 0 ? new Map<number, string>() : anahtariCoz(parts.slice(keyAt).map((p) => p.metin).join("\n"));
  let topluHarf: string | null = null;
  if (keyAt >= 0) {
    for (const p of parts.slice(keyAt)) {
      const th = topluAnahtarHarfi(p.metin);
      if (th) topluHarf = th;
    }
  }
  const keyless = keyAt < 0 ? parts : parts.slice(0, keyAt);
  const coverEnd = kapakSonu(keyless);
  const body = keyless.slice(coverEnd);
  const declaredCount = coverEnd ? bildirilenSoruSayisi(keyless.slice(0, coverEnd)) : null;
  const ayriBolumler: AyriBelgeBolumu[] = coverEnd ? [ayriBolum("kapak", keyless.slice(0, coverEnd))] : [];
  const sorular: HtmlSoru[] = [];
  let cur: Birikim | null = null;
  let skipped = coverEnd;
  let pending: BelgeParcasi[] = [];
  const owned = new Set<BelgeParcasi>();
  let choiceList: Element | null = null;
  type Ortak = { ilk: number; son: number; parts: BelgeParcasi[] };
  const ortaklar: Ortak[] = [];
  let ortakGirdi: Ortak | null = null;
  const belirsizKuyruklar: number[] = [];
  let siraAnahtar: string[] | null = null;
  const finish = () => { if (cur) sorular.push(bitir(cur, key, topluHarf)); };
  const option = (p: BelgeParcasi, idx: number, text: string) => {
    if (!cur) return;
    owned.add(p);
    if (idx !== cur.opt.length) cur.engeller.push("Seçenek etiketleri eksik, tekrarlı veya sırasız.");
    cur.opt.push(text); cur.engeller.push(...p.engeller); cur.notlar.push(...p.notlar);
    if (p.gorseller.length || p.tabloSayisi) cur.engeller.push("Seçenekteki görsel/tablo henüz desteklenmiyor.");
  };
  const kuyrukKapanisMi = (from: number) =>
    from < body.length && body.slice(from).every((r) => bagimsizSonParagrafMi(r) && (kapanisDilegiMi(r.metin) || topluAnahtarHarfi(r.metin) !== null));
  const kuyrukSiraAnahtari = (from: number, beklenenSayi?: number): string[] | null => {
    if (key.size > 0 || from >= body.length) return null;
    const harfler = siraAnahtarParcaMi(body[from]);
    if (!harfler) return null;
    if (beklenenSayi !== undefined && harfler.length !== beklenenSayi) return null;
    return from + 1 === body.length || kuyrukKapanisMi(from + 1) ? harfler : null;
  };
  const numarasizCache = new Map<string, boolean>();
  const numarasizSoruAdayi = (from: number, toplamSoruSayisi: number): boolean => {
    const cacheKey = `${from}:${toplamSoruSayisi}`;
    if (numarasizCache.has(cacheKey)) return numarasizCache.get(cacheKey)!;
    const sonuc = ((): boolean => {
      if (from >= body.length) return false;
      const p = body[from];
      if (p.tip === "tablo" || p.tabloSayisi > 0) return false;
      if (p.liste?.belirsizNumara && !p.liste.altListe) return false;
      if (soruNo(p.metin) || ortakSoruAraligi(p.metin) || secenekIsareti(p.metin)
        || anahtarBasligiMi(p.metin) || sayfaBasligiMi(p) || kapanisDilegiMi(p.metin)
        || topluAnahtarHarfi(p.metin) || siraAnahtarHarfleri(p.metin)) return false;

      const satirIci = inlineSiklar(p.metin, 0);
      if (satirIci) {
        return satirIci.opts.length >= 4 && etiketsizSoruKokuMu(satirIci.stem);
      }
      if (!etiketsizSoruKokuMu(p.metin)) return false;

      const sonraki = body[from + 1];
      if (sonraki?.liste?.belirsizNumara && sonraki.liste.sayi === 5 && sonraki.liste.kaynak !== p.liste?.kaynak) {
        return true;
      }

      let devamSayisi = 0;
      for (let j = from + 1; j < body.length && devamSayisi <= 6; j++) {
        const next = body[j];
        if (sayfaBasligiMi(next)) continue;
        if (tabloSecenekleri(next)) return true;
        const inl = inlineSiklar(next.metin, 0);
        if (inl && !inl.stem && inl.opts.length >= 4) return true;
        if (soruNo(next.metin) || ortakSoruAraligi(next.metin) || anahtarBasligiMi(next.metin)) break;
        const m = secenekIsareti(next.metin);
        if (m) {
          if (m.idx !== 0) break;
          let beklenen = 1;
          for (let k = j + 1; k < body.length && beklenen < 4; k++) {
            const optPart = body[k];
            if (sayfaBasligiMi(optPart)) continue;
            const nextInl = inlineSiklar(optPart.metin, beklenen);
            if (nextInl && !nextInl.stem) {
              for (const o of nextInl.opts) if (o.idx === beklenen) beklenen++;
              continue;
            }
            const nm = secenekIsareti(optPart.metin);
            if (nm) {
              if (nm.idx === beklenen) beklenen++;
              else break;
            } else if (soruNo(optPart.metin) || anahtarBasligiMi(optPart.metin) || ortakSoruAraligi(optPart.metin)) {
              break;
            }
          }
          return beklenen >= 4;
        }
        devamSayisi++;
      }

      if (from + 6 <= body.length && body.slice(from + 1, from + 6).every((part) => etiketsizSecenekParcasiMi(part, p.sahip))) {
        let end = from + 6;
        while (end < body.length && sayfaBasligiMi(body[end]) && !body[end].gorseller.length && !body[end].tabloSayisi && !body[end].engeller.length) end++;
        if (end === body.length
          || kuyrukKapanisMi(end)
          || kuyrukSiraAnahtari(end, toplamSoruSayisi) !== null
          || ortakSoruAraligi(body[end].metin) !== null
          || soruAdayi(body, end, true, 5, true) !== null
          || numarasizSoruAdayi(end, toplamSoruSayisi + 1)
          || sonEkMi(body.slice(end), false)) {
          return true;
        }
      }
      return false;
    })();
    numarasizCache.set(cacheKey, sonuc);
    return sonuc;
  };

  for (let i = 0; i < body.length; i++) {
    const p = body[i];
    const ortak = ortakSoruAraligi(p.metin);
    if (ortak) {
      finish(); cur = null; choiceList = null;
      ortakGirdi = { ...ortak, parts: [p] }; ortaklar.push(ortakGirdi);
      continue;
    }
    const candidate = soruAdayi(body, i, !!cur || sorular.length > 0, cur?.opt.length ?? 0, cur !== null);
    if (cur?.opt.length === 5 && !p.sahip && !candidate && !secenekIsareti(p.metin)) {
      const counted = declaredCount === cur.no && sorular.length === cur.no - 1
        && sorular.every((q, index) => q.no === index + 1 && q.secenekler.length === 5);
      if (sonEkMi(body.slice(i), counted)) {
        ayriBolumler.push(ayriBolum("ek", body.slice(i))); skipped += body.length - i; break;
      }
    }
    if (ortakGirdi && !candidate) { ortakGirdi.parts.push(p); continue; }
    if (candidate) ortakGirdi = null;
    const next = body[i + 1];
    if (cur?.opt.length === 5 && p.kaynak.tagName === "H1" && p.metin.length <= 100
      && p.metin === p.metin.toLocaleUpperCase("tr-TR") && !p.metin.includes("?") && !candidate
      && !p.gorseller.length && !p.tabloSayisi && !p.engeller.length
      && !/<(?:sup|sub)>/.test(p.html)
      && next && (ortakSoruAraligi(next.metin) || soruNo(next.metin))) {
      finish(); cur = null; choiceList = null; skipped++; continue;
    }
    if (sayfaBasligiMi(p) && !candidate && !secenekIsareti(p.metin) && !inlineSiklar(p.metin)
      && !p.gorseller.length && !p.tabloSayisi && !p.engeller.length) { skipped++; continue; }
    if ((cur?.opt.length === 4 || cur?.opt.length === 5) && kuyrukKapanisMi(i)) {
      const th = topluAnahtarHarfi(p.metin);
      if (th) topluHarf = th;
      skipped++; continue;
    }
    if (cur && (cur.opt.length === 4 || cur.opt.length === 5) && !siraAnahtar) {
      const adayHarfler = kuyrukSiraAnahtari(i);
      if (adayHarfler) {
        const tumOptSayilari = [...sorular.map((q) => q.secenekler.length), cur.opt.length];
        const gecerli = adayHarfler.length >= 2 && adayHarfler.length === tumOptSayilari.length
          && adayHarfler.every((h, idx) => {
            const hi = HARFLER.indexOf(h);
            return hi >= 0 && hi < tumOptSayilari[idx];
          });
        if (gecerli) {
          siraAnahtar = adayHarfler;
          skipped++;
          continue;
        }
        cur.engeller.push(`Seçeneklerden sonraki metnin soru veya sayfa içeriği olduğu belirsiz: ${p.metin}`);
        belirsizKuyruklar.push(cur.no);
        continue;
      }
    }
    if (p.liste?.belirsizNumara && p.liste.sayi === 5 && cur && (cur.opt.length === 0 || choiceList === p.liste.kaynak)) {
      choiceList = p.liste.kaynak;
      option(p, p.liste.index, p.liste.hamMetin);
      continue;
    }
    if (candidate) {
      // Before choices, two plain numeric markers can be main questions or
      // stem subitems. Keep both visible and quarantine the whole unfinished
      // chain so a final fragment cannot inherit the choices and become ready.
      const uncertainBoundary = cur?.opt.length === 0;
      const boundaryWarning = "Seçeneklerden önceki sayısal kök sınırı belirsiz; ilgili soru adaylarını kontrol edin.";
      if (uncertainBoundary) cur!.engeller.push(boundaryWarning);
      finish();
      cur = { no: candidate.no, sahip: p.sahip, kok: [], opt: [], engeller: [], notlar: [] };
      for (const context of ortaklar.filter(x => candidate.no >= x.ilk && candidate.no <= x.son)) {
        cur.kok.push(...context.parts); cur.engeller.push(...context.parts.flatMap(x => x.engeller));
        cur.notlar.push(`${context.ilk}–${context.son} sorularının ortak açıklaması korundu.`);
        cur.ortak ??= context;
        context.parts.forEach(x => owned.add(x));
      }
      choiceList = null;
      if (uncertainBoundary) cur.engeller.push(boundaryWarning);
      if (candidate.belirsiz) cur.engeller.push("Soru adayı ile kök sınırı belirsiz; kontrol edin.");
      if (pending.length) {
        cur.kok.push(...pending);
        if (!p.sahip || pending.some((x) => x.sahip !== p.sahip)) cur.engeller.push("Soru öncesindeki tablo/görselin hangi köke ait olduğu belirsiz.");
        cur.engeller.push(...pending.flatMap((x) => x.engeller));
        pending.forEach((x) => owned.add(x)); pending = [];
      }
      const stem = { ...p, metin: candidate.kok, html: numarayiAt(p.html) };
      const run = inlineSiklar(candidate.kok);
      if (run) {
        stem.metin = run.stem; stem.html = kacisla(run.stem);
        if (p.gorseller.length || p.tabloSayisi) cur.engeller.push("Satır içi zengin seçenek/kök sınırı belirsiz.");
        stem.gorseller = []; stem.tabloSayisi = 0;
      }
      cur.kok.push(stem); cur.engeller.push(...p.engeller); cur.notlar.push(...p.notlar);
      owned.add(p);
      if (run) for (const o of run.opts) option(p, o.idx, o.metin);
      continue;
    }
    const mevcutSayi = sorular.length + (cur ? 1 : 0);
    if ((!cur || cur.opt.length === 4 || cur.opt.length === 5) && numarasizSoruAdayi(i, mevcutSayi + 1)) {
      finish();
      const siradakiNo = (sorular.at(-1)?.no ?? 0) + 1;
      cur = { no: siradakiNo, sahip: p.sahip, kok: [], opt: [], engeller: [], notlar: ["Soru numarası yoktu; sıradaki numara verildi."] };
      for (const context of ortaklar.filter((x) => siradakiNo >= x.ilk && siradakiNo <= x.son)) {
        cur.kok.push(...context.parts); cur.engeller.push(...context.parts.flatMap((x) => x.engeller));
        cur.notlar.push(`${context.ilk}–${context.son} sorularının ortak açıklaması korundu.`);
        cur.ortak ??= context;
        context.parts.forEach((x) => owned.add(x));
      }
      choiceList = null;
      if (pending.length) {
        cur.kok.push(...pending);
        if (!p.sahip || pending.some((x) => x.sahip !== p.sahip)) cur.engeller.push("Soru öncesindeki tablo/görselin hangi köke ait olduğu belirsiz.");
        cur.engeller.push(...pending.flatMap((x) => x.engeller));
        pending.forEach((x) => owned.add(x)); pending = [];
      }
      const stem = { ...p };
      const run = inlineSiklar(p.metin, 0);
      if (run) {
        stem.metin = run.stem; stem.html = kacisla(run.stem);
        if (p.gorseller.length || p.tabloSayisi) cur.engeller.push("Satır içi zengin seçenek/kök sınırı belirsiz.");
        stem.gorseller = []; stem.tabloSayisi = 0;
      }
      cur.kok.push(stem); cur.engeller.push(...p.engeller); cur.notlar.push(...p.notlar);
      owned.add(p);
      if (run) for (const o of run.opts) option(p, o.idx, o.metin);
      continue;
    }
    if (!cur) {
      const th = bagimsizSonParagrafMi(p) ? topluAnahtarHarfi(p.metin) : null;
      if (th) topluHarf = th;
      const coverTable = p.tip === "tablo" && (/(?:ad[ıi]\s*(?:ve\s*)?soyad[ıi]|öğrenci\s*(?:no|numara))/i.test(p.metin)
        || (/ders/i.test(p.metin) && /soru\s*say/i.test(p.metin)));
      if ((p.tip === "tablo" && !coverTable) || p.gorseller.length || p.engeller.length) pending.push(p);
      else skipped++;
      continue;
    }
    const mark = secenekIsareti(p.metin);
    const run = inlineSiklar(p.metin, cur.opt.length);
    const matrix = cur.opt.length === 0 ? tabloSecenekleri(p) : null;
    if (matrix) {
      let outsideChoice = false;
      for (let j = i + 1; j < body.length; j++) {
        if (soruNo(body[j].metin) || ortakSoruAraligi(body[j].metin)) break;
        if (secenekIsareti(body[j].metin) || inlineSiklar(body[j].metin)) { outsideChoice = true; break; }
      }
      if (!outsideChoice) {
        cur.kok.push(p); cur.opt.push(...matrix); owned.add(p);
        cur.notlar.push("A–E seçenek matrisi özgün tablo ve satır içerikleriyle korundu.");
        continue;
      }
    }
    if (run && !run.stem) {
      for (const o of run.opts) option(p, o.idx, o.metin);
    } else if (mark) option(p, mark.idx, mark.metin);
    else if (cur.opt.length === 0) {
      const sonKok = cur.kok[cur.kok.length - 1]?.metin ?? "";
      if (!cur.engeller.length && etiketsizSoruKokuMu(sonKok) && i + 5 <= body.length
        && body.slice(i, i + 5).every((part) => etiketsizSecenekParcasiMi(part, cur!.sahip))) {
        let end = i + 5;
        while (end < body.length && sayfaBasligiMi(body[end]) && !body[end].gorseller.length && !body[end].tabloSayisi && !body[end].engeller.length) end++;
        const counted = declaredCount === cur.no && sorular.length === cur.no - 1
          && sorular.every((q, index) => q.no === index + 1 && q.secenekler.length === 5);
        const sinirTemiz = end === body.length || kuyrukKapanisMi(end)
          || kuyrukSiraAnahtari(end, sorular.length + 1) !== null
          || ortakSoruAraligi(body[end].metin) !== null
          || soruAdayi(body, end, true, 5, true) !== null
          || numarasizSoruAdayi(end, sorular.length + 2)
          || sonEkMi(body.slice(end), counted);
        if (sinirTemiz) {
          for (let k = 0; k < 5; k++) option(body[i + k], k, body[i + k].metin);
          cur.notlar.push("Şık harfi olmayan 5 ardışık paragraf A–E seçeneği olarak ayrıştırıldı.");
          i += 4;
          continue;
        }
      }
      if (p.sahip && cur.sahip && p.sahip !== cur.sahip) cur.engeller.push("İçerik başka bir soru yerleşimine ait; kök sınırı belirsiz.");
      cur.kok.push(p); cur.engeller.push(...p.engeller); cur.notlar.push(...p.notlar); owned.add(p);
    } else if (p.tabloSayisi || p.gorseller.length || p.engeller.length) {
      cur.engeller.push("Seçenek sonrasında zengin içeriğin sahibi belirsiz veya seçenek içeriği desteklenmiyor.", ...p.engeller);
      owned.add(p);
      if (!p.sahip) pending.push(p);
    } else if ((p.sahip && p.sahip === cur.sahip) || cur.opt.length < 5) cur.opt[cur.opt.length - 1] += " " + p.metin;
    else {
      cur.engeller.push(`Seçeneklerden sonraki metnin soru veya sayfa içeriği olduğu belirsiz: ${p.metin}`);
      belirsizKuyruklar.push(cur.no);
    }
  }
  finish();
  let siraAnahtarUygulandi = false;
  if (siraAnahtar && siraAnahtar.length === sorular.length) {
    for (let idx = 0; idx < sorular.length; idx++) {
      const q = sorular[idx];
      const harf = siraAnahtar[idx];
      const hi = HARFLER.indexOf(harf);
      if (hi >= 0 && hi < q.secenekler.length) {
        if (!key.has(q.no)) key.set(q.no, harf);
        q.dogruIndex = hi;
        if (q.uyari === "Doğru şık anahtarda yok") q.uyari = undefined;
      }
    }
    siraAnahtarUygulandi = true;
  }
  if (topluHarf) {
    for (const q of sorular) {
      if (!key.has(q.no)) key.set(q.no, topluHarf);
      if (q.dogruIndex === null && (q.secenekler.length === 4 || q.secenekler.length === 5)) {
        const idx = HARFLER.indexOf(topluHarf);
        if (idx >= 0) {
          q.dogruIndex = idx;
          if (q.uyari === "Doğru şık anahtarda yok") q.uyari = undefined;
        }
      }
    }
  }
  for (let i = 0; i < sorular.length; i++) {
    const q = sorular[i];
    const duplicates = sorular.filter((s) => s.no === q.no).length > 1;
    const backwards = i > 0 && q.no < sorular[i - 1].no;
    if (duplicates || (backwards && !options.wordNumaralariDogrulandi)) {
      q.aktarimEngelleri?.push("Soru numarası tekrarlı veya geriye dönüyor; cevap sahipliği belirsiz.");
      q.uyari = q.aktarimEngelleri?.join(" ");
      if (duplicates) q.dogruIndex = null;
    }
    if (backwards && options.wordNumaralariDogrulandi && !duplicates) q.bicimNotlari?.push(
      "Word sütun sırası farklı; özgün soru numarası korundu. İçeriği kaynak belgeyle karşılaştırın.");
    if (backwards && options.wordNumaralariDogrulandi && belirsizKuyruklar.some(no => no >= q.no && no <= sorular[i - 1].no)) {
      for (const related of sorular.filter(x => x.no >= q.no && x.no <= sorular[i - 1].no)) {
        related.aktarimEngelleri?.push("Word sütunları arasında bölünmüş metnin hangi soruya ait olduğu belirsiz; kaynağı düzenleyin.");
      }
    }
  }
  const genelUyarilar: string[] = [];
  if (!sorular.length) genelUyarilar.push("Belgede numaralı soru bulunamadı.");
  const anahtarVar = key.size > 0 || siraAnahtarUygulandi;
  if (!anahtarVar && sorular.length) genelUyarilar.push("Cevap anahtarı algılanamadı; doğru şıkları elle işaretleyin.");
  if (pending.length) {
    const orphanWarning = "Aktarım engeli: soru ile ilişkilendirilemeyen tablo/görsel veya desteklenmeyen içerik var.";
    genelUyarilar.push(orphanWarning);
    for (const q of sorular) { q.aktarimEngelleri?.push(orphanWarning); q.uyari = q.aktarimEngelleri?.join(" "); }
  }
  for (const context of ortaklar) if (!sorular.some(q => q.no >= context.ilk && q.no <= context.son)) {
    const warning = `${context.ilk}–${context.son} ortak açıklaması bir soruyla eşleşmedi; kaynak metni kontrol edin.`;
    genelUyarilar.push(warning);
    for (const q of sorular) q.aktarimEngelleri?.push(warning);
  }
  if (options.wordNumaralariDogrulandi) sorular.sort((a, b) => a.no - b.no);
  return { sorular, anahtarVar, genelUyarilar, ayriBolumler, ozet: { atlananBlokSayisi: skipped,
    gorselSayisi: [...owned].reduce((n, p) => n + p.gorseller.length, 0), veriTablosuSayisi: [...owned].reduce((n, p) => n + p.tabloSayisi, 0),
    duzen: body.some((p) => p.sahip) ? "Soru yerleşim tabloları ve metin blokları" : "Paragraf ve liste blokları" } };
}
