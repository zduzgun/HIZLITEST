// Basım HTML'i (saf): kapak + iki sütunlu sorular, ve cevap anahtarı. WebView2 bunu PDF'e yazdırır.
import { HARFLER, grupYonergesi } from "./kitapcik";
import { guvenliHtml, kacisla } from "./guvenli-html";
import { fontFaceCss } from "./yazi-tipi";
import type { Kitapcik, SinavGirdi } from "./tipler";

const STIL = `
@page { size: A4; margin: 15mm; }
* { box-sizing: border-box; }
body { font-family: 'Noto Sans', sans-serif; font-size: 10pt; line-height: 1.35; color: #000; margin: 0; }
.kapak { min-height: 260mm; text-align: center; page-break-after: always; break-after: page; }
.kapak .ust { font-weight: 700; font-size: 12pt; margin: 0; }
.kapak .ders { font-size: 16pt; font-weight: 700; margin: 14mm 0 2mm; }
.kapak .sinav { font-size: 13pt; margin: 0 0 2mm; }
.kapak .tur { display: inline-block; border: 2px solid #000; padding: 4mm 10mm; font-size: 18pt; font-weight: 700; margin: 10mm 0; }
.kapak table.ogrenci { width: 100%; border-collapse: collapse; margin: 6mm 0; text-align: left; }
.kapak table.ogrenci td { border: 1px solid #000; padding: 3mm; height: 11mm; }
.kapak ol.yonerge { text-align: left; margin-top: 8mm; }
.sorular { column-count: 2; column-gap: 8mm; column-rule: 0.3pt solid #999; }
.soru { break-inside: avoid; page-break-inside: avoid; margin: 0 0 5mm; overflow-wrap: anywhere; }
.soru table { max-width: 100%; }
.soru .no { font-weight: 700; margin-right: 1.5mm; }
.soru .kok p { margin: 0 0 1.5mm; }
.soru .kok p:first-child { display: inline; }
.sik { margin: 0.8mm 0 0 4mm; }
.sik .harf { font-weight: 700; margin-right: 1.5mm; }
.sik p { display: inline; margin: 0; }
.grup-baslik { break-inside: avoid; break-after: avoid; border: 0.5pt solid #000; padding: 2mm; margin: 0 0 3mm; }
.grup-baslik .yonerge { font-weight: 700; margin: 0 0 1.5mm; }
img { max-width: 100%; max-height: 120mm; display: block; margin: 1.5mm 0; }
table { border-collapse: collapse; }
td, th { border: 0.5pt solid #000; padding: 0.8mm 1.5mm; overflow-wrap: anywhere; }
.anahtar-sayfa h1 { font-size: 14pt; text-align: center; }
.anahtar { break-inside: avoid; margin: 0 0 8mm; }
.anahtar h2 { font-size: 12pt; margin: 0 0 2mm; }
.anahtar table { width: 100%; }
.anahtar td { text-align: center; width: 10%; }
`;

function sablon(baslik: string, govde: string): string {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${kacisla(baslik)}</title>`
    + `<style>${fontFaceCss()}\n${STIL}</style></head><body>${govde}</body></html>`;
}

function kapakHtml(s: SinavGirdi, dersAd: string, harf: string): string {
  const k = s.kapak;
  const yonergeler = k.yonergeler
    .map((y) => y.replace(/\{N\}/g, String(s.sikSayisi)).replace(/\{S\}/g, String(k.sureDakika)))
    .map((y) => `<li>${kacisla(y)}</li>`)
    .join("");
  return `<section class="kapak">`
    + k.ustSatirlar.map((u) => `<p class="ust">${kacisla(u)}</p>`).join("")
    + `<p class="ders">${kacisla(dersAd)}</p>`
    + `<p class="sinav">${kacisla(k.sinavAdi)}</p>`
    + `<p class="sinav">Tarih: ${kacisla(k.tarih)} &nbsp; Süre: ${k.sureDakika} dakika</p>`
    + `<div class="tur">KİTAPÇIK TÜRÜ: ${kacisla(harf)}</div>`
    + `<table class="ogrenci"><tr><td>Adı Soyadı:</td></tr><tr><td>Öğrenci No:</td></tr><tr><td>İmza:</td></tr></table>`
    + `<ol class="yonerge">${yonergeler}</ol>`
    + `</section>`;
}

export function kitapcikHtml(s: SinavGirdi, dersAd: string, k: Kitapcik): string {
  const parcalar: string[] = [];
  k.ogeler.forEach((oge, i) => {
    const soru = s.sorular[oge.soruSira];
    const grup = soru.grupAnahtari;
    const oncekiGrup = i > 0 ? s.sorular[k.ogeler[i - 1].soruSira].grupAnahtari : null;
    if (grup !== null && grup !== oncekiGrup) {
      let son = i;
      while (son + 1 < k.ogeler.length && s.sorular[k.ogeler[son + 1].soruSira].grupAnahtari === grup) son++;
      parcalar.push(
        `<div class="grup-baslik"><p class="yonerge">${grupYonergesi(i + 1, son + 1)}</p>`
          + `${guvenliHtml(soru.grupOrtakHtml ?? "")}</div>`,
      );
    }
    const siklar = oge.sikDizilimi
      .map((orij, gosterilen) =>
        `<div class="sik"><span class="harf">${HARFLER[gosterilen]})</span>${guvenliHtml(soru.secenekler[orij].html)}</div>`)
      .join("");
    parcalar.push(
      `<div class="soru"><span class="no">${i + 1}.</span><div class="kok" style="display:inline">${guvenliHtml(soru.kokHtml)}</div>${siklar}</div>`,
    );
  });
  return sablon(
    `${dersAd} ${s.kapak.sinavAdi} Kitapçık ${k.harf}`,
    kapakHtml(s, dersAd, k.harf) + `<section class="sorular">${parcalar.join("")}</section>`,
  );
}

const SATIR = 10;

export function cevapAnahtariHtml(s: SinavGirdi, dersAd: string, kitapciklar: Kitapcik[]): string {
  const tablolar = kitapciklar.map((k) => {
    const satirlar: string[] = [];
    for (let i = 0; i < k.ogeler.length; i += SATIR) {
      const dilim = k.ogeler.slice(i, i + SATIR);
      satirlar.push(
        `<tr>${dilim.map((_, j) => `<th>${i + j + 1}</th>`).join("")}</tr>`
          + `<tr>${dilim.map((o) => `<td class="cevap">${o.dogruHarf}</td>`).join("")}</tr>`,
      );
    }
    return `<div class="anahtar"><h2>Kitapçık ${kacisla(k.harf)}</h2><table>${satirlar.join("")}</table></div>`;
  });
  return sablon(
    `${dersAd} ${s.kapak.sinavAdi} Cevap Anahtarı`,
    `<section class="anahtar-sayfa"><h1>${kacisla(dersAd)} - ${kacisla(s.kapak.sinavAdi)}<br>CEVAP ANAHTARI</h1>${tablolar.join("")}</section>`,
  );
}
