// MediCalender - Toplu soru ayristirici (esnek + sezgisel)
// Word'den kopyala-yapistir veya .docx/.doc'tan cikan duz metni soru+sik+anahtar'a cevirir.
//
// Kesin bilgi: tum sorular 5 secenekli (A-E) coktan secmelidir. Bu degismez
// bir KISIT olarak kullanilir (soru sinirlarini netlestirir, eksik/fazla isaretlenir).
//
// Desteklenen soru numarasi bicimleri:  "1." "1)" "1-" "1 :" "1 " (bosluk),  "Soru 1"
// Desteklenen sik isaretleri:          "A)" "A." "A-" "A:" ve kucuk harf "a)" vb.;
//                                       ayrica "( A )" gibi parantezli.
//                                       Tek satira sikismis "A) x B) y ..." da ayrilir.
// Desteklenen anahtar bicimleri:
//   - tablo/sekme:  "Soru No \t Dogru Cevap" sonra "1 \t A"
//   - satir basi:   "1 A" / "1) A" / "1- A" / "1: A"
//   - ardisik:      ayri satirlarda once tum nolar sonra tum harfler (eski yontem)

import { baytBasliyorMu, DOCX_MAX_BYTES, wordDosyasiniDogrula, zipImzasiVarMi } from "./upload-security";

export interface AyristirilmisSoru {
  no: number;
  kok: string;
  kokHtml?: string | null;
  secenekler: string[];
  dogruIndex: number | null;
  uyari?: string;
}

export interface AyristirmaSonucu {
  sorular: AyristirilmisSoru[];
  anahtarVar: boolean;
  genelUyarilar: string[];
  bicim?: BicimBilgi;
}

export interface BicimBilgi {
  soruAyrac: string; // ".", ")", "-", ":" veya ""
  sikAyrac: string;
}

export const HARFLER = ["A", "B", "C", "D", "E"];

// Bir satir CEVAP ANAHTARI basligi mi?
// 1) Ifade satirin BASINDA olmali (opsiyonel "1." numara sonrasi). Boylece hem
//    kapaktaki "...sorularin cevaplari, kitapcikla..." cumlesi, hem de bir sik
//    metninin sonuna yapismis "Hijyen aliskanliklari CEVAP ANAHTARI" gibi
//    artiklar baslik sayilmaz (sorular ortasinda yanlis kesme olmaz).
// 2) Ek olarak "anahtar" kelimesi gecmeli VEYA satir kisa olmali (<=45).
export function anahtarBasligiMi(ln: string): boolean {
  const t = ln.trim();
  if (!/^(?:\d+[.)]\s*)?cevap(?:\s*anahtar[ıi]?|lar[ıi]?)\b/i.test(t)) return false;
  return /anahtar/i.test(t) || t.length <= 45;
}

// "Tüm soruların yanıtları A şıkkı olarak düzenlenmiştir." gibi toplu anahtar cümlesi.
export function topluAnahtarHarfi(ln: string): string | null {
  const t = ln.trim();
  const m = t.match(
    /^(?:not\s*:\s*)?(?:tüm|bütün)\s+sorular[ıi]n\s+(?:doğru\s+)?(?:yan[ıi]t(?:lar[ıi])?|cevap(?:lar[ıi])?)\s+([A-Ea-e])(?:\s*['’]?\s*d[ıi]r|\s*(?:şıkk[ıi]|seçeneği)(?:d[ıi]r)?(?:\s+(?:olarak|şeklinde|biçiminde)\s+\S+)?|\s+(?:olarak|şeklinde|biçiminde)\s+\S+)[.!]*$/i
  );
  return m ? m[1].toUpperCase() : null;
}

// Belge sonundaki bağımsız kısa kapanış dileği veya selamlama satırı.
export function kapanisDilegiMi(ln: string): boolean {
  return /^(?:(?:tüm\s+katılımcılara|hepinize)\s+)?(?:başarılar\s+dil(?:eriz|iyoruz|erim|iyorum)|başarı\s+dile(?:ğiyle|klerimizle)|sayg[ıi]lar[ıi]mla|sayg[ıi]lar[ıi]m[ıi]zla|iyi\s+çal[ıi]şmalar(?:\s+dil(?:erim|eriz|iyorum|iyoruz))?)[.!]*$/i.test(
    ln.trim()
  );
}

// Boşluk doldurma soru kökü işareti ("________", "………", "...").
export function boslukDoldurmaMi(ln: string): boolean {
  return /(?:_{3,}|…{2,}|(?:^|[\s“"'(])(?:\.{3,}|…)(?:[\s”"'),.:;]|$))/.test(ln);
}

// Soru işareti, boşluk doldurma ya da emir/tamamlama ifadesiyle biten soru kökü mü?
export function etiketsizSoruKokuMu(ln: string): boolean {
  const t = ln.trim();
  if (!t) return false;
  if (/\?\s*$/.test(t)) return true;
  const kelimeSayisi = t.split(/\s+/).filter(Boolean).length;
  if (boslukDoldurmaMi(t) && (kelimeSayisi >= 3 || t.length >= 15)) return true;
  return (
    kelimeSayisi >= 3 &&
    /(?:aşağıdakilerden\s+hangisi(?:dir)?|hangisi\s+(?:doğrudur|yanlıştır|değildir|uygundur|görülür|bulunur|olur|geçerlidir|söylenebilir|söylenemez)|seçiniz|işaretleyiniz|belirleyiniz|tamamlayınız|bulunuz|eşleştiriniz)\s*[.:]?\s*$/i.test(
      t
    )
  );
}

// Belge sonundaki bitişik ("aabca") veya ayraçlı ("A C D", "a-c-b-d") sıra cevap anahtarı harfleri.
export function siraAnahtarHarfleri(ln: string): string[] | null {
  const t = ln.trim();
  if (/^[A-Ea-e]{2,}$/.test(t)) return [...t.toUpperCase()];
  if (/^[A-Ea-e](?:[\s,\-–;]+[A-Ea-e])+$/.test(t)) return t.toUpperCase().split(/[\s,\-–;]+/);
  return null;
}

// Sik/kok metninin SONUNA yapismis "CEVAP ANAHTARI" gibi sayfa-basligi
// artiklarini ayiklar (kitapcik iki-sutun/header tasmasi). Gercek bir sik
// "cevap anahtari" ile bitmez.
export function metinKuyrukTemizle(s: string): string {
  return s.replace(/\s*cevap\s*anahtar(?:lar)?[ıi]?\s*$/i, "").trim();
}

// Kok icindeki Roma rakamli alt madde mi? ("I. ..", "II) ..", "III- ..", "IV: ..")
// Bu satirlar koke birlestirilmez, ayri satir olarak korunur (duzenli gorunum).
export function altMaddeMi(ln: string): boolean {
  return /^[IVX]{1,4}\s*[\)\.\-:]\s+\S/.test(ln.trim());
}

// Basit HTML kacisi.
export function kacisHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Cok satirli kok metnini (alt maddeler "\n" ile ayrilmis) satir satir <p> HTML'e cevirir.
export function kokMetniniHtmlYap(kok: string): string {
  return kok
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<p>${kacisHtml(s)}</p>`)
    .join("\n");
}

// Sik satiri mi? Oran ("A/B", "c/s") ve birim ("d/dk") haric tum yaygin ayraclar desteklenir.
export function harfSecenegiCoz(ln: string, fDahil = false): { idx: number; metin: string } | null {
  const std = ln.match(
    fDahil
      ? /^\(?\s*([A-Fa-f])\s*(?:\.\)|[-\u2013]\)|[\)\.\-\u2013:])\s*([\s\S]*)$/
      : /^\(?\s*([A-Ea-e])\s*(?:\.\)|[-\u2013]\)|[\)\.\-\u2013:])\s*([\s\S]*)$/,
  );
  if (std) {
    return { idx: std[1].toUpperCase().charCodeAt(0) - 65, metin: std[2].trim() };
  }
  const boslukluEgik = ln.match(
    fDahil
      ? /^\(?\s*([A-Fa-f])\s*\/(?:\s+([\s\S]*)|\s*)$/
      : /^\(?\s*([A-Ea-e])\s*\/(?:\s+([\s\S]*)|\s*)$/,
  );
  if (boslukluEgik) {
    return { idx: boslukluEgik[1].toUpperCase().charCodeAt(0) - 65, metin: (boslukluEgik[2] ?? "").trim() };
  }
  const bitisikEgik = ln.match(
    fDahil
      ? /^\(?\s*([A-Fa-f])\/([^\s/]{2,}[\s\S]*)$/
      : /^\(?\s*([A-Ea-e])\/([^\s/]{2,}[\s\S]*)$/,
  );
  if (bitisikEgik) {
    const harf = bitisikEgik[1];
    const metin = bitisikEgik[2].trim();
    if (harf === harf.toLowerCase() && /^(?:dk|sn|ml|dl|cl|mm|cm|mg|kg|lt|mol)\b/.test(metin)) {
      return null;
    }
    return { idx: harf.toUpperCase().charCodeAt(0) - 65, metin };
  }
  return null;
}

export function sikHarfi(ln: string): { idx: number; metin: string } | null {
  return harfSecenegiCoz(ln, false);
}

// Soru basligi mi? Donus: numara + kalan kok.
// NOT: Gercek soru numarasi MUTLAKA ayrac ( . ) - : ) tasir. Ayracsiz "numara +
// metin" (or. kapaktaki "27 EKIM 2021" tarihi ya da kok ici "1 litre cozelti")
// soru sanilmaz; boylece kitapcik kapagi sahte soru uretmez.
export function ortakSoruAraligi(ln: string): { ilk: number; son: number } | null {
  const match = ln.trim().match(/^(?:soru(?:lar)?|questions?)\s+(\d{1,3})\s*[-–—]\s*(\d{1,3})(?:\s|[.:])/i)
    ?? ln.trim().match(/^(\d{1,3})\s*(?:ve|[-–—])\s*(\d{1,3})\.?\s*(?:no(?:lu|[.]?\s*lu)?|numaralı)?\s*sorular[ıi]\s+(?:aşağıdaki|verilen)\s+(?:bilgiye|metne|açıklamaya|tabloya|şekle|vakaya)\s+göre\s+(?:cevaplandırınız|cevaplayınız|yanıtlayınız)[.!]*$/i);
  if (!match) return null;
  const ilk = Number(match[1]), son = Number(match[2]);
  return ilk > 0 && son >= ilk && son - ilk < 50 ? { ilk, son } : null;
}

// HIZLITEST: ortak metin başlık satırından sonra kalan metin (aynı satırda yazılmış vaka).
// Saf yönerge satırında ("5-6. soruları aşağıdaki vakaya göre yanıtlayınız.") boş döner.
export function ortakBaslikKalani(ln: string): string {
  const s = ln.trim();
  const onek = s.match(/^(?:soru(?:lar)?|questions?)\s+\d{1,3}\s*[-–—]\s*\d{1,3}\s*[.:]?\s*/i);
  return onek ? s.slice(onek[0].length).trim() : "";
}

export function soruNo(ln: string): { no: number; kok: string } | null {
  if (/^(?:soru(?:lar)?|questions?)\s+\d+\s*[-–—]\s*\d+/i.test(ln.trim())) return null;
  const parantezli = ln.match(/^\(\s*(\d{1,3})\s*\)\s*([\s\S]*)$/);
  if (parantezli) return { no: Number(parantezli[1]), kok: parantezli[2].trim() };
  // "Soru 12:" / "SORU 12 -" / "Soru 12/" gibi
  let m = ln.match(/^soru\s*(\d+)\s*(?:\.\)|[-\u2013]\)|[\)\.\-\u2013:/])?\s*(.*)$/i);
  if (m) return { no: parseInt(m[1]), kok: m[2].trim() };
  // "12." "12)" "12-" "12:" "12.)" "12-)" + metin (ayni satirda)
  m = ln.match(/^(\d{1,3})\s*(?:\.\)|[-\u2013]\)|[\)\.\-\u2013:])\s*(.+)$/);
  if (m) return { no: parseInt(m[1]), kok: m[2].trim() };
  // "12/" "12 /" + metin (kesir veya "2 / 4" haric)
  m = ln.match(/^(\d{1,3})\s*\/\s+(.+)$/);
  if (m && !/^\d+\s*$/.test(m[2])) return { no: parseInt(m[1]), kok: m[2].trim() };
  // Bitisik "12/Metin" (kesir "1/2" ve birim "1/ml", "1/mol", "1/sn" haric)
  m = ln.match(/^(\d{1,3})\/((?:[A-ZÇĞİÖŞÜ"“'(]|[a-zçğıöşü]{4,})[\s\S]*)$/);
  if (m && m[2].trim().length >= 3) return { no: parseInt(m[1]), kok: m[2].trim() };
  // "12." / "12)" / "12/" tek basina - soru metni sonraki satir(lar)da (kitapcik bicimi)
  m = ln.match(/^(\d{1,3})\s*(?:\.\)|[-\u2013]\)|[\)\.\-\u2013:/])\s*$/);
  if (m) return { no: parseInt(m[1]), kok: "" };
  return null;
}

// Satir ici birden cok sik: "A) x B) y ... E) z" veya bir satira bolunmus
// "C) z D) w E) v" gibi. beklenenIdx ile (cur.opt.length) hangi harften
// baslamasi gerektigi bilinir; ascending ardisik run o harften baslamali.
// Donus: kok onundeki metin (stem) + ayiklanan siklar.
export function inlineSiklar(
  ln: string,
  beklenenIdx = 0
): { stem: string; opts: { idx: number; metin: string }[] } | null {
  const re = /(?:^|[\s(])([A-Ea-e])(?:\.\)|[-\u2013]\)|[).:]|[-\u2013/](?=\s|$))/g;
  const marks: { start: number; after: number; idx: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(ln))) {
    const harfPos = m.index + m[0].lastIndexOf(m[1]);
    marks.push({ start: harfPos, after: re.lastIndex, idx: HARFLER.indexOf(m[1].toUpperCase()) });
  }
  if (marks.length < 2) return null;

  // En uzun, birer artan ardisik run'i bul.
  let best: typeof marks = [];
  let run: typeof marks = [marks[0]];
  for (let i = 1; i < marks.length; i++) {
    if (marks[i].idx === run[run.length - 1].idx + 1) run.push(marks[i]);
    else {
      if (run.length > best.length) best = run;
      run = [marks[i]];
    }
  }
  if (run.length > best.length) best = run;

  // Run beklenen harften baslamali (genelde A veya kaldigi yer).
  if (best.length < 2 || best[0].idx !== beklenenIdx) return null;

  const stem = ln.slice(0, best[0].start).trim();
  const opts = best.map((mk, i) => {
    const son = i + 1 < best.length ? best[i + 1].start : ln.length;
    return { idx: mk.idx, metin: ln.slice(mk.after, son).trim() };
  });
  return { stem, opts };
}

// Belgenin baskin soru ve sik ayraclarini sayimla tespit eder (bilgilendirme).
export function bicimTespit(govde: string): BicimBilgi {
  const soruSay: Record<string, number> = {};
  const sikSay: Record<string, number> = {};
  for (const ham of govde.split("\n")) {
    const ln = ham.trim();
    let m = ln.match(/^\d{1,3}\s*(\.\)|[-\u2013]\)|[)\.\-\u2013:]|\/(?=\s+\D|\s*$|(?:[A-ZÇĞİÖŞÜ"“'(]|[a-zçğıöşü]{4,})))/);
    if (m) soruSay[m[1]] = (soruSay[m[1]] || 0) + 1;
    m = ln.match(/^\(?\s*[A-Ea-e]\s*(\.\)|[-\u2013]\)|[)\.\-\u2013:]|\/(?=\s|$|[^\s/]{2,}))/);
    if (m) sikSay[m[1]] = (sikSay[m[1]] || 0) + 1;
  }
  const dom = (o: Record<string, number>) =>
    Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  return { soruAyrac: dom(soruSay), sikAyrac: dom(sikSay) };
}

export function soruAyristir(metin: string): AyristirmaSonucu {
  const normal = metin
    .replace(/\r\n/g, "\n")
    .replace(/ /g, " ") // nbsp
    .replace(/[ \t]+\n/g, "\n");
  const genelUyarilar: string[] = [];

  // Govde / anahtar ayrimi. Baslik cesitleri: "Cevap Anahtarı", "Cevaplar",
  // "Cevapları", "... Sorularının Cevapları". Metin ortasindaki "cevap"
  // kelimesine takilmamak icin SON eslesmeyi (anahtar genelde sonda) al.
  const basHam = [
    ...normal.matchAll(/^.*cevap(?:\s*anahtar[ıi]?|lar[ıi]?)\b.*$/gim),
  ].filter((m) => anahtarBasligiMi(m[0]));
  const son = basHam.length ? basHam[basHam.length - 1] : null;
  const govde = son ? normal.slice(0, son.index) : normal;
  const anahtarBolum = son ? normal.slice(son.index!) : "";

  const anahtar = anahtariCoz(anahtarBolum);
  const bicim = bicimTespit(govde);
  let topluHarf: string | null = null;

  // Sorular
  const sorular: AyristirilmisSoru[] = [];
  let cur: { no: number; kok: string; opt: string[]; adaySiklar: string[] } | null = null;

  const adaylariKokeEkle = (hedef: { kok: string; adaySiklar: string[] }) => {
    for (const s of hedef.adaySiklar) {
      hedef.kok += (altMaddeMi(s) || altMaddeMi(hedef.kok.split("\n").pop() ?? "") ? "\n" : " ") + s;
    }
    hedef.adaySiklar = [];
  };

  const optEkle = (o: { idx: number; metin: string }) => {
    if (cur && o.idx === cur.opt.length && cur.opt.length < 5) {
      if (cur.adaySiklar.length) adaylariKokeEkle(cur);
      cur.opt.push(o.metin);
      return true;
    }
    return false;
  };

  const tumSatirlar = govde.split("\n").map((s) => s.trim()).filter(Boolean);
  let adaySiraSatiri: string | null = null;
  let adaySiraHarfler: string[] | null = null;
  while (tumSatirlar.length > 0) {
    const kuyruk = tumSatirlar[tumSatirlar.length - 1];
    const th = topluAnahtarHarfi(kuyruk);
    if (th) {
      topluHarf = th;
      tumSatirlar.pop();
      continue;
    }
    if (kapanisDilegiMi(kuyruk)) {
      tumSatirlar.pop();
      continue;
    }
    if (anahtar.size === 0 && !topluHarf && !adaySiraSatiri) {
      const sh = siraAnahtarHarfleri(kuyruk);
      if (sh) {
        adaySiraSatiri = kuyruk;
        adaySiraHarfler = sh;
        tumSatirlar.pop();
        continue;
      }
    }
    break;
  }

  const numarasizDuzMetinSoruMu = (satirlar: string[], index: number): boolean => {
    const ln = satirlar[index];
    if (!ln || soruNo(ln) || sikHarfi(ln) || altMaddeMi(ln) || ortakSoruAraligi(ln)
      || anahtarBasligiMi(ln) || topluAnahtarHarfi(ln) || kapanisDilegiMi(ln) || siraAnahtarHarfleri(ln)) {
      return false;
    }
    const satirIci = inlineSiklar(ln, 0);
    if (satirIci) return satirIci.opts.length >= 4 && etiketsizSoruKokuMu(satirIci.stem);
    if (!etiketsizSoruKokuMu(ln)) return false;

    for (let j = index + 1; j < satirlar.length && j <= index + 6; j++) {
      const s = satirlar[j];
      const inl = inlineSiklar(s, 0);
      if (inl && !inl.stem && inl.opts.length >= 4) return true;
      if (soruNo(s) || ortakSoruAraligi(s) || anahtarBasligiMi(s)) break;
      const sik = sikHarfi(s);
      if (sik) {
        if (sik.idx !== 0) break;
        let beklenen = 1;
        for (let k = j + 1; k < satirlar.length && beklenen < 4; k++) {
          const ns = satirlar[k];
          const ninl = inlineSiklar(ns, beklenen);
          if (ninl && !ninl.stem) {
            for (const o of ninl.opts) if (o.idx === beklenen) beklenen++;
            continue;
          }
          const nsik = sikHarfi(ns);
          if (nsik) {
            if (nsik.idx === beklenen) beklenen++;
            else break;
          } else if (soruNo(ns) || anahtarBasligiMi(ns) || ortakSoruAraligi(ns)) {
            break;
          }
        }
        return beklenen >= 4;
      }
    }

    if (index + 6 <= satirlar.length) {
      const adaylar = satirlar.slice(index + 1, index + 6);
      const hepsiSik = adaylar.every(
        (s) => !soruNo(s) && !sikHarfi(s) && !inlineSiklar(s) && !altMaddeMi(s)
          && !etiketsizSoruKokuMu(s) && !anahtarBasligiMi(s) && !topluAnahtarHarfi(s) && !kapanisDilegiMi(s)
      );
      if (hepsiSik) {
        const end = index + 6;
        return end === satirlar.length
          || soruNo(satirlar[end]) !== null
          || ortakSoruAraligi(satirlar[end]) !== null
          || anahtarBasligiMi(satirlar[end])
          || topluAnahtarHarfi(satirlar[end]) !== null
          || kapanisDilegiMi(satirlar[end])
          || numarasizDuzMetinSoruMu(satirlar, end);
      }
    }
    return false;
  };

  const sorulariCoz = (satirlar: string[]): AyristirilmisSoru[] => {
    const sonuc: AyristirilmisSoru[] = [];
    cur = null;
    for (let i = 0; i < satirlar.length; i++) {
      const ln = satirlar[i];
      if (anahtarBasligiMi(ln)) break;
      const th = topluAnahtarHarfi(ln);
      if (th) {
        topluHarf = th;
        continue;
      }

      const q = soruNo(ln);
      const sik = sikHarfi(ln);
      // Yeni soru: numara mevcut sorudan BUYUK olmali (monotonik); yoksa
      // "1 litre cozelti" gibi kok ici sayilar soru basligi sanilir.
      // Ek olarak: mevcut soru zaten 5 sik topladiysa yeni numara kesin yeni soru.
      const yeniSoru = !!q && (!cur || q!.no > cur.no);

      // 1) Aktif sorunun bekledigi sik(lar) - tek veya satir ici cok.
      if (cur && cur.opt.length < 5) {
        const inl = inlineSiklar(ln, cur.opt.length);
        if (inl && inl.opts.length >= 2 && !inl.stem) {
          for (const o of inl.opts) if (!optEkle(o)) break;
          continue;
        }
        if (sik && sik.idx === cur.opt.length) {
          if (cur.adaySiklar.length) adaylariKokeEkle(cur);
          cur.opt.push(sik.metin);
          continue;
        }
      }

      // 2) Yeni soru basligi.
      if (yeniSoru && q && (!cur || cur.opt.length >= 2 || cur.opt.length === 5 || !sik)) {
        if (cur) sonuc.push(bitir(cur, anahtar, topluHarf));
        cur = { no: q.no, kok: q.kok, opt: [], adaySiklar: [] };
        // Soru ayni satirda siklari da iceriyor olabilir: "1. metin A) x B) y ..."
        const inl = inlineSiklar(q.kok, 0);
        if (inl && inl.opts.length >= 2) {
          cur.kok = inl.stem;
          for (const o of inl.opts) if (!optEkle(o)) break;
        }
        continue;
      }

      // 2b) Numarasiz soru basligi (net sik kaniti ile).
      if (!q && !sik && (!cur || cur.opt.length >= 4 || (cur.opt.length === 0 && cur.adaySiklar.length === 5))
        && numarasizDuzMetinSoruMu(satirlar, i)) {
        if (cur) sonuc.push(bitir(cur, anahtar, topluHarf));
        const siradakiNo = (sonuc.at(-1)?.no ?? 0) + 1;
        cur = { no: siradakiNo, kok: ln, opt: [], adaySiklar: [] };
        const inl = inlineSiklar(ln, 0);
        if (inl && inl.opts.length >= 4) {
          cur.kok = inl.stem;
          for (const o of inl.opts) if (!optEkle(o)) break;
        }
        continue;
      }

      // 3) Devam satirlari.
      if (cur && cur.opt.length === 0) {
        if (etiketsizSoruKokuMu(cur.kok) && !altMaddeMi(ln) && !ln.includes("?") && !boslukDoldurmaMi(ln) && !etiketsizSoruKokuMu(ln)) {
          cur.adaySiklar.push(ln);
        } else {
          if (cur.adaySiklar.length) adaylariKokeEkle(cur);
          // Roma rakamli alt madde (I. II. III. ...) ayri satir kalsin; digerleri birlessin.
          cur.kok += (altMaddeMi(ln) || altMaddeMi(cur.kok.split("\n").pop() ?? "") ? "\n" : " ") + ln;
        }
      } else if (cur && cur.opt.length > 0) {
        cur.opt[cur.opt.length - 1] += " " + ln; // sik metni devami
      }
    }
    if (cur) sonuc.push(bitir(cur, anahtar, topluHarf));
    return sonuc;
  };

  let siraAnahtarUygulandi = false;
  const ilkSonuc = sorulariCoz(tumSatirlar);
  const siraGecerli = adaySiraHarfler !== null
    && adaySiraHarfler.length >= 2
    && adaySiraHarfler.length === ilkSonuc.length
    && adaySiraHarfler.every((h, idx) => HARFLER.indexOf(h) < ilkSonuc[idx].secenekler.length);

  if (siraGecerli && adaySiraHarfler) {
    for (let idx = 0; idx < ilkSonuc.length; idx++) {
      const q = ilkSonuc[idx];
      const harf = adaySiraHarfler[idx];
      const hi = HARFLER.indexOf(harf);
      if (!anahtar.has(q.no)) anahtar.set(q.no, harf);
      q.dogruIndex = hi;
      if (q.uyari === "Doğru şık anahtarda yok") q.uyari = undefined;
    }
    siraAnahtarUygulandi = true;
    sorular.push(...ilkSonuc);
  } else if (adaySiraSatiri) {
    sorular.push(...sorulariCoz([...tumSatirlar, adaySiraSatiri]));
  } else {
    sorular.push(...ilkSonuc);
  }

  if (sorular.length === 0) {
    genelUyarilar.push("Metinde numaralı soru bulunamadı. Örnek biçim: '1. soru', 'A) şık'...");
  }
  const anahtarVar = anahtar.size > 0 || siraAnahtarUygulandi;
  if (!anahtarVar && sorular.length > 0) {
    genelUyarilar.push("Cevap anahtarı algılanamadı; doğru şıkları elle işaretleyin.");
  }
  if (bicim.soruAyrac || bicim.sikAyrac) {
    genelUyarilar.push(
      `Algılanan biçim: soru "1${bicim.soruAyrac}", şık "A${bicim.sikAyrac}".`
    );
  }

  return { sorular, anahtarVar, genelUyarilar, bicim };
}

// Anahtar basligi (Cevap Anahtari / Cevaplar / Cevaplari) regex'i.
export const ANAHTAR_BASLIK = /cevap(?:\s*anahtar[ıi]?|lar[ıi]?)\b/i;

// Cevap anahtarini cesitli bicimlerden cozer.
export function anahtariCoz(bolum: string): Map<number, string> {
  const anahtar = new Map<number, string>();
  if (!bolum) return anahtar;

  // 1) Satir ici eslesmeler: "1 A", "1) A", "1- A", "1: A", "1.A", "1/A", tab dahil
  for (const m of bolum.matchAll(/(\d{1,3})\s*(?:\.\)|[-\u2013]\)|[\)\.\-\u2013:/\t ])\s*([A-Ea-e])\b/g)) {
    anahtar.set(parseInt(m[1]), m[2].toUpperCase());
  }
  if (anahtar.size > 0) return anahtar;

  // 2) Ardisik bloklar: once tum numaralar, sonra tum harfler (ayri satirlar)
  const nums = [...bolum.matchAll(/^\s*(\d{1,3})\s*$/gm)].map((m) => parseInt(m[1]));
  const harfs = [...bolum.matchAll(/^\s*([A-Ea-e])\s*$/gm)].map((m) => m[1].toUpperCase());
  const n = Math.min(nums.length, harfs.length);
  for (let i = 0; i < n; i++) anahtar.set(nums[i], harfs[i]);

  return anahtar;
}

const OLE2_IMZA = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

// Word 97-2003 OLE2 (MS-CFB + MS-DOC) ikili akışından paragraf HTML'i çıkarır.
export function docIkiliHtmlCikar(buffer: ArrayBuffer): string {
  if (buffer.byteLength < 512 || buffer.byteLength > DOCX_MAX_BYTES) {
    throw new Error("DOC dosya boyutu geçerli değil.");
  }
  const bytes = new Uint8Array(buffer);
  if (!baytBasliyorMu(bytes, OLE2_IMZA)) {
    throw new Error("DOC dosyası geçerli bir OLE2 kapsayıcısı değil.");
  }
  const view = new DataView(buffer);
  const sectorShift = view.getUint16(30, true);
  if (sectorShift !== 9 && sectorShift !== 12) {
    throw new Error("DOC sektör boyutu desteklenmiyor.");
  }
  const sectorSize = 1 << sectorShift;
  const miniSectorShift = view.getUint16(32, true);
  if (miniSectorShift !== 6) {
    throw new Error("DOC mini sektör boyutu desteklenmiyor.");
  }
  const miniSectorSize = 1 << miniSectorShift;
  const maxSectors = Math.floor((buffer.byteLength - sectorSize) / sectorSize);
  if (maxSectors <= 0) {
    throw new Error("DOC sektör tablosu eksik.");
  }

  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const s = view.getUint32(76 + i * 4, true);
    if (s < maxSectors) fatSectors.push(s);
  }
  let difatSec = view.getUint32(68, true);
  const numDifat = Math.min(view.getUint32(72, true), maxSectors);
  const seenDifat = new Set<number>();
  for (let d = 0; d < numDifat && difatSec < maxSectors && !seenDifat.has(difatSec); d++) {
    seenDifat.add(difatSec);
    const base = (difatSec + 1) * sectorSize;
    const entriesPerSec = (sectorSize >>> 2) - 1;
    for (let i = 0; i < entriesPerSec; i++) {
      const s = view.getUint32(base + i * 4, true);
      if (s < maxSectors) fatSectors.push(s);
    }
    difatSec = view.getUint32(base + entriesPerSec * 4, true);
  }

  const entriesPerFat = sectorSize >>> 2;
  const fat = new Uint32Array(fatSectors.length * entriesPerFat);
  for (let f = 0; f < fatSectors.length; f++) {
    const base = (fatSectors[f] + 1) * sectorSize;
    for (let i = 0; i < entriesPerFat; i++) {
      fat[f * entriesPerFat + i] = view.getUint32(base + i * 4, true);
    }
  }

  const readChain = (startSec: number, expectedSize?: number): Uint8Array => {
    const chunks: Uint8Array[] = [];
    const visited = new Set<number>();
    let sec = startSec;
    let total = 0;
    const limit = expectedSize !== undefined ? expectedSize : buffer.byteLength;
    while (sec < maxSectors && !visited.has(sec) && total < limit) {
      visited.add(sec);
      const start = (sec + 1) * sectorSize;
      chunks.push(bytes.subarray(start, start + sectorSize));
      total += sectorSize;
      sec = sec < fat.length ? fat[sec] : 0xfffffffe;
    }
    const out = new Uint8Array(total);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.byteLength;
    }
    return expectedSize !== undefined ? out.subarray(0, Math.min(expectedSize, out.byteLength)) : out;
  };

  const firstDirSector = view.getUint32(48, true);
  if (firstDirSector >= maxSectors) {
    throw new Error("DOC dizin sektörü bulunamadı.");
  }
  const dirBytes = readChain(firstDirSector);
  const dirView = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);
  const streams = new Map<string, { start: number; size: number; type: number }>();
  const utf16 = new TextDecoder("utf-16le");
  for (let off = 0; off + 128 <= dirBytes.byteLength; off += 128) {
    const nameLen = dirView.getUint16(off + 64, true);
    const objType = dirBytes[off + 66];
    if ((objType !== 2 && objType !== 5) || nameLen < 2 || nameLen > 64) continue;
    const name = utf16.decode(dirBytes.subarray(off, off + nameLen - 2));
    const start = dirView.getUint32(off + 116, true);
    const size = dirView.getUint32(off + 120, true);
    streams.set(objType === 5 ? "__ROOT__" : name, { start, size, type: objType });
  }

  const miniCutoff = view.getUint32(56, true) || 4096;
  const firstMiniFat = view.getUint32(60, true);
  const rootEntry = streams.get("__ROOT__");
  const miniStream = rootEntry && rootEntry.start < maxSectors ? readChain(rootEntry.start, rootEntry.size) : null;
  const miniFatBytes = firstMiniFat < maxSectors ? readChain(firstMiniFat) : null;
  const miniFatView = miniFatBytes ? new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength) : null;

  const getStream = (name: string): Uint8Array | null => {
    const entry = streams.get(name);
    if (!entry || entry.size === 0) return null;
    if (entry.size < miniCutoff && miniStream && miniFatView) {
      const maxMini = Math.floor(miniStream.byteLength / miniSectorSize);
      const chunks: Uint8Array[] = [];
      const visited = new Set<number>();
      let sec = entry.start;
      let total = 0;
      while (sec < maxMini && !visited.has(sec) && total < entry.size) {
        visited.add(sec);
        const start = sec * miniSectorSize;
        chunks.push(miniStream.subarray(start, start + miniSectorSize));
        total += miniSectorSize;
        sec = sec * 4 + 4 <= miniFatView.byteLength ? miniFatView.getUint32(sec * 4, true) : 0xfffffffe;
      }
      const out = new Uint8Array(total);
      let at = 0;
      for (const c of chunks) {
        out.set(c, at);
        at += c.byteLength;
      }
      return out.subarray(0, Math.min(entry.size, out.byteLength));
    }
    return readChain(entry.start, entry.size);
  };

  const wordDoc = getStream("WordDocument");
  if (!wordDoc || wordDoc.byteLength < 154) {
    throw new Error("DOC içinde WordDocument akışı bulunamadı.");
  }
  const wordView = new DataView(wordDoc.buffer, wordDoc.byteOffset, wordDoc.byteLength);
  const wIdent = wordView.getUint16(0, true);
  if (wIdent !== 0xa5ec && wIdent !== 0xa5dc) {
    throw new Error("DOC başlık imzası geçerli değil.");
  }
  const flags = wordView.getUint16(10, true);
  if ((flags & 0x0100) !== 0) {
    throw new Error("DOC dosyası şifreli olduğu için okunamadı.");
  }
  const ccpText = wordView.getUint32(76, true);
  const csw = wordView.getUint16(32, true);
  const cslwOffset = 34 + csw * 2;
  const cslw = cslwOffset + 2 <= wordDoc.byteLength ? wordView.getUint16(cslwOffset, true) : 22;
  const rgFcLcbOffset = cslwOffset + 2 + cslw * 4;
  const cbRgFcLcb = rgFcLcbOffset + 2 <= wordDoc.byteLength ? wordView.getUint16(rgFcLcbOffset, true) : 0;
  const fcClxOffset = rgFcLcbOffset + 2 + 33 * 8;
  const tableName = (flags & 0x0200) !== 0 ? "1Table" : "0Table";
  const tableStream = getStream(tableName) ?? getStream(tableName === "1Table" ? "0Table" : "1Table");
  const win1254 = new TextDecoder("windows-1254");
  let rawText = "";

  if (tableStream && cbRgFcLcb > 33 && fcClxOffset + 8 <= wordDoc.byteLength) {
    const fcClx = wordView.getUint32(fcClxOffset, true);
    const lcbClx = wordView.getUint32(fcClxOffset + 4, true);
    if (lcbClx > 0 && fcClx + lcbClx <= tableStream.byteLength) {
      const clx = tableStream.subarray(fcClx, fcClx + lcbClx);
      const clxView = new DataView(clx.buffer, clx.byteOffset, clx.byteLength);
      let pos = 0;
      while (pos < clx.byteLength && clx[pos] === 0x01) {
        if (pos + 3 > clx.byteLength) break;
        pos += 3 + clxView.getUint16(pos + 1, true);
      }
      if (pos + 5 <= clx.byteLength && clx[pos] === 0x02) {
        const lcb = clxView.getUint32(pos + 1, true);
        const plcStart = pos + 5;
        const n = Math.floor((lcb - 4) / 12);
        for (let k = 0; k < n && plcStart + (n + 1) * 4 + (k + 1) * 8 <= clx.byteLength; k++) {
          const cpStart = clxView.getUint32(plcStart + k * 4, true);
          const cpEnd = clxView.getUint32(plcStart + (k + 1) * 4, true);
          if (cpStart >= ccpText || cpEnd <= cpStart) break;
          const charCount = Math.min(cpEnd, ccpText) - cpStart;
          const pcdOffset = plcStart + (n + 1) * 4 + k * 8;
          const fcValue = clxView.getUint32(pcdOffset + 2, true);
          const compressed = (fcValue & 0x40000000) !== 0;
          if (compressed) {
            const byteStart = (fcValue & ~0x40000000) >>> 1;
            if (byteStart + charCount <= wordDoc.byteLength) {
              rawText += win1254.decode(wordDoc.subarray(byteStart, byteStart + charCount));
            }
          } else {
            const byteStart = fcValue & ~0x40000000;
            if (byteStart + charCount * 2 <= wordDoc.byteLength) {
              rawText += utf16.decode(wordDoc.subarray(byteStart, byteStart + charCount * 2));
            }
          }
        }
      }
    }
  }

  if (!rawText) {
    const fcMin = wordView.getUint32(24, true);
    const fcMac = Math.min(wordView.getUint32(28, true), wordDoc.byteLength);
    if (fcMac > fcMin && fcMin < wordDoc.byteLength) {
      const slice = wordDoc.subarray(fcMin, fcMac);
      const isUtf16 = ccpText > 0 && slice.byteLength >= ccpText * 2;
      rawText = isUtf16
        ? utf16.decode(slice.subarray(0, ccpText * 2))
        : win1254.decode(slice.subarray(0, ccpText || slice.byteLength));
    }
  }

  const fieldCleaned = rawText.replace(/\u0013[\s\S]*?(?:\u0014([\s\S]*?)\u0015|\u0015)/g, "$1");
  const htmlSatirlar: string[] = [];
  for (const parca of fieldCleaned.split(/[\r\n\u0007\u000b\u000c]+/)) {
    const gorselYerTutucu = /[\u0001\u0008]/.test(parca);
    const temiz = parca.replace(/[\u0000-\u001f]/g, "").trim();
    if (temiz) htmlSatirlar.push(`<p>${kacisHtml(temiz)}</p>`);
    if (gorselYerTutucu) htmlSatirlar.push('<p><img src="doc://gorsel-kayip" alt="soru görseli"></p>');
  }
  if (!htmlSatirlar.length) {
    throw new Error("DOC belgesinde okunabilir soru metni bulunamadı.");
  }
  return htmlSatirlar.join("\n");
}

export type DocCozumSonucu =
  | { ok: true; tur: "docx"; buffer: ArrayBuffer }
  | { ok: true; tur: "doc"; html: string }
  | { ok: false; error: string };

export async function docDosyasiniCoz(file: File): Promise<DocCozumSonucu> {
  const dogrulama = wordDosyasiniDogrula(file, "doc");
  if (!dogrulama.ok) return dogrulama;
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (zipImzasiVarMi(bytes)) {
    return { ok: true, tur: "docx", buffer };
  }
  if (baytBasliyorMu(bytes, OLE2_IMZA)) {
    try {
      const html = docIkiliHtmlCikar(buffer);
      return { ok: true, tur: "doc", html };
    } catch (cause) {
      return {
        ok: false,
        error: cause instanceof Error ? cause.message : "DOC dosyası okunamadı.",
      };
    }
  }
  return { ok: false, error: "Dosya geçerli bir Word (.doc) belgesi değil." };
}

function bitir(
  cur: { no: number; kok: string; opt: string[]; adaySiklar?: string[] },
  anahtar: Map<number, string>,
  topluHarf: string | null = null
): AyristirilmisSoru {
  if (cur.opt.length === 0 && cur.adaySiklar?.length === 5) {
    cur.opt = [...cur.adaySiklar];
  } else if (cur.adaySiklar?.length) {
    for (const s of cur.adaySiklar) {
      cur.kok += (altMaddeMi(s) || altMaddeMi(cur.kok.split("\n").pop() ?? "") ? "\n" : " ") + s;
    }
  }
  if (!anahtar.has(cur.no) && topluHarf) {
    anahtar.set(cur.no, topluHarf);
  }
  const harf = anahtar.get(cur.no);
  let dogruIndex = harf ? HARFLER.indexOf(harf) : null;
  if (dogruIndex !== null && (dogruIndex < 0 || dogruIndex >= cur.opt.length)) dogruIndex = null;
  let uyari: string | undefined;
  if (cur.opt.length !== 4 && cur.opt.length !== 5) uyari = `${cur.opt.length} şık bulundu (4 ya da 5 olmalı)`;
  else if (dogruIndex === null) uyari = "Doğru şık anahtarda yok";
  const kok = cur.kok.trim();
  const opt = cur.opt.map((o) => metinKuyrukTemizle(o));
  // Alt madde (cok satirli) varsa duzenli gorunum icin kokHtml uret.
  const kokHtml = kok.includes("\n") ? kokMetniniHtmlYap(kok) : null;
  return {
    no: cur.no,
    kok,
    kokHtml,
    secenekler: opt,
    dogruIndex,
    uyari,
  };
}
