// Saf TypeScript OOXML (.docx) kitapçık üreteci.
// Ağ çıkışı yok; WebView2'de ve testlerde doğrudan Uint8Array üretir.
import JSZip from "jszip";
import { guvenliHtml } from "./guvenli-html";
import { HARFLER, grupYonergesi } from "./kitapcik";
import type { Kitapcik, SinavGirdi } from "./tipler";

type Stil = {
  kalin?: boolean;
  italik?: boolean;
  altiCizili?: boolean;
  altSimge?: boolean;
  ustSimge?: boolean;
};

type GorselKaydi = {
  rId: string;
  dosyaAdi: string;
  uzanti: string;
  icerikTuru: string;
  baytlar: Uint8Array;
};

const MAX_SUTUN_GENISLIK_EMU = 2_950_000;
const MAX_YUKSEKLIK_EMU = 3_600_000;
const EMU_PER_PX = 9525;

function xmlTemizle(metin: string): string {
  return metin.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
}

function xmlKacis(metin: string): string {
  return xmlTemizle(metin)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function base64Bayta(b64: string): Uint8Array {
  const temiz = b64.replace(/\s+/g, "");
  const ikili = atob(temiz);
  const out = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) out[i] = ikili.charCodeAt(i);
  return out;
}

function gorselBoyutu(baytlar: Uint8Array, tur: string): { genislik: number; yukseklik: number } {
  const fallback = { genislik: 400, yukseklik: 260 };
  if (baytlar.length >= 24 && tur === "image/png" && baytlar[0] === 0x89 && baytlar[1] === 0x50) {
    const view = new DataView(baytlar.buffer, baytlar.byteOffset, baytlar.byteLength);
    const w = view.getUint32(16, false);
    const h = view.getUint32(20, false);
    if (w > 0 && h > 0) return { genislik: w, yukseklik: h };
  }
  if (baytlar.length >= 10 && tur === "image/gif" && baytlar[0] === 0x47 && baytlar[1] === 0x49) {
    const view = new DataView(baytlar.buffer, baytlar.byteOffset, baytlar.byteLength);
    const w = view.getUint16(6, true);
    const h = view.getUint16(8, true);
    if (w > 0 && h > 0) return { genislik: w, yukseklik: h };
  }
  if (baytlar.length >= 4 && (tur === "image/jpeg" || tur === "image/jpg") && baytlar[0] === 0xff && baytlar[1] === 0xd8) {
    let i = 2;
    while (i + 9 < baytlar.length) {
      if (baytlar[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = baytlar[i + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      const len = (baytlar[i + 2] << 8) | baytlar[i + 3];
      const sof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (sof && i + 9 <= baytlar.length) {
        const h = (baytlar[i + 5] << 8) | baytlar[i + 6];
        const w = (baytlar[i + 7] << 8) | baytlar[i + 8];
        if (w > 0 && h > 0) return { genislik: w, yukseklik: h };
      }
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return fallback;
}

function sigdirEmu(px: { genislik: number; yukseklik: number }, maxCx: number): { cx: number; cy: number } {
  let cx = px.genislik * EMU_PER_PX;
  let cy = px.yukseklik * EMU_PER_PX;
  const olcek = Math.min(1, maxCx / cx, MAX_YUKSEKLIK_EMU / cy);
  cx = Math.max(100_000, Math.round(cx * olcek));
  cy = Math.max(100_000, Math.round(cy * olcek));
  return { cx, cy };
}

function runXml(metin: string, stil: Stil = {}, boyutYarimPt?: number): string {
  const rPrParca: string[] = [];
  if (stil.kalin) rPrParca.push("<w:b/>");
  if (stil.italik) rPrParca.push("<w:i/>");
  if (stil.altiCizili) rPrParca.push('<w:u w:val="single"/>');
  if (stil.altSimge) rPrParca.push('<w:vertAlign w:val="subscript"/>');
  else if (stil.ustSimge) rPrParca.push('<w:vertAlign w:val="superscript"/>');
  if (boyutYarimPt) rPrParca.push(`<w:sz w:val="${boyutYarimPt}"/><w:szCs w:val="${boyutYarimPt}"/>`);
  const rPr = rPrParca.length ? `<w:rPr>${rPrParca.join("")}</w:rPr>` : "";
  return `<w:r>${rPr}<w:t xml:space="preserve">${xmlKacis(metin)}</w:t></w:r>`;
}

function paragrafXml(
  icerik: string,
  ayar: {
    hiza?: "center" | "left";
    keepLines?: boolean;
    keepNext?: boolean;
    solGirinti?: number;
    sonraBosluk?: number;
    onceBosluk?: number;
    cerceve?: boolean;
  } = {},
): string {
  const pPr: string[] = [];
  if (ayar.keepNext) pPr.push("<w:keepNext/>");
  if (ayar.keepLines) pPr.push("<w:keepLines/>");
  if (ayar.cerceve) {
    pPr.push(
      '<w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="334155"/>' +
        '<w:left w:val="single" w:sz="4" w:space="6" w:color="334155"/>' +
        '<w:bottom w:val="single" w:sz="4" w:space="4" w:color="334155"/>' +
        '<w:right w:val="single" w:sz="4" w:space="6" w:color="334155"/></w:pBdr>',
    );
  }
  if (ayar.onceBosluk !== undefined || ayar.sonraBosluk !== undefined) {
    const before = ayar.onceBosluk !== undefined ? ` w:before="${ayar.onceBosluk}"` : "";
    const after = ayar.sonraBosluk !== undefined ? ` w:after="${ayar.sonraBosluk}"` : "";
    pPr.push(`<w:spacing${before}${after}/>`);
  }
  if (ayar.solGirinti !== undefined) {
    pPr.push(`<w:ind w:left="${ayar.solGirinti}"/>`);
  }
  if (ayar.hiza === "center") pPr.push('<w:jc w:val="center"/>');
  const pPrXml = pPr.length ? `<w:pPr>${pPr.join("")}</w:pPr>` : "";
  return `<w:p>${pPrXml}${icerik}</w:p>`;
}

class DocxBaglam {
  gorseller: GorselKaydi[] = [];
  private imgSayac = 0;

  gorselEkle(src: string, maxCx = MAX_SUTUN_GENISLIK_EMU): string {
    const m = src.match(/^data:(image\/(?:png|jpeg|jpg|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!m) return "";
    const tur = m[1].toLowerCase();
    const uzanti = tur === "image/jpeg" || tur === "image/jpg" ? "jpg" : tur.split("/")[1];
    const baytlar = base64Bayta(m[2]);
    this.imgSayac++;
    const id = this.imgSayac;
    const rId = `rIdImg${id}`;
    const dosyaAdi = `image${id}.${uzanti}`;
    this.gorseller.push({ rId, dosyaAdi, uzanti, icerikTuru: tur === "image/jpg" ? "image/jpeg" : tur, baytlar });

    const { cx, cy } = sigdirEmu(gorselBoyutu(baytlar, tur), maxCx);
    return (
      `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">` +
      `<wp:extent cx="${cx}" cy="${cy}"/>` +
      `<wp:docPr id="${id}" name="Resim ${id}"/>` +
      `<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
      `<pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${dosyaAdi}"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
      `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
      `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
    );
  }

  satirIciDonustur(node: Node, stil: Stil = {}, maxCx = MAX_SUTUN_GENISLIK_EMU): string {
    if (node.nodeType === 3) {
      const metin = node.textContent ?? "";
      return metin ? runXml(metin, stil) : "";
    }
    if (node.nodeType !== 1) return "";
    const el = node as Element;
    const tag = el.tagName.toUpperCase();
    if (tag === "BR") return "<w:r><w:br/></w:r>";
    if (tag === "IMG") return this.gorselEkle(el.getAttribute("src") ?? "", maxCx);

    const yeniStil: Stil = { ...stil };
    if (tag === "STRONG" || tag === "B") yeniStil.kalin = true;
    else if (tag === "EM" || tag === "I") yeniStil.italik = true;
    else if (tag === "U") yeniStil.altiCizili = true;
    else if (tag === "SUB") {
      yeniStil.altSimge = true;
      yeniStil.ustSimge = false;
    } else if (tag === "SUP") {
      yeniStil.ustSimge = true;
      yeniStil.altSimge = false;
    }

    return Array.from(el.childNodes)
      .map((c) => this.satirIciDonustur(c, yeniStil, maxCx))
      .join("");
  }

  tabloDonustur(table: HTMLTableElement, soruIcinde: boolean): string {
    const satirlar = Array.from(table.rows);
    if (satirlar.length === 0) return "";
    const aktifRowspan: number[] = [];
    let azamiSutun = 1;
    const matris: ({ hucre: HTMLTableCellElement; colspan: number; rowspan: number } | "devam")[][] = [];

    for (const tr of satirlar) {
      const row: ({ hucre: HTMLTableCellElement; colspan: number; rowspan: number } | "devam")[] = [];
      let col = 0;
      const hucreler = Array.from(tr.cells);
      for (const cell of hucreler) {
        while ((aktifRowspan[col] ?? 0) > 0) {
          row.push("devam");
          aktifRowspan[col]--;
          col++;
        }
        const colspan = Math.max(1, Math.min(20, Number(cell.getAttribute("colspan") || 1) || 1));
        const rowspan = Math.max(1, Math.min(50, Number(cell.getAttribute("rowspan") || 1) || 1));
        row.push({ hucre: cell, colspan, rowspan });
        for (let k = 0; k < colspan; k++) {
          if (rowspan > 1) aktifRowspan[col + k] = rowspan - 1;
        }
        col += colspan;
      }
      while ((aktifRowspan[col] ?? 0) > 0) {
        row.push("devam");
        aktifRowspan[col]--;
        col++;
      }
      azamiSutun = Math.max(azamiSutun, col);
      matris.push(row);
    }

    const sutunGenisligi = Math.max(400, Math.floor(4600 / azamiSutun));
    const grid = Array.from({ length: azamiSutun }, () => `<w:gridCol w:w="${sutunGenisligi}"/>`).join("");
    const tblPr =
      '<w:tblPr><w:tblW w:w="5000" w:type="pct"/>' +
      '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="475569"/>' +
      '<w:left w:val="single" w:sz="4" w:space="0" w:color="475569"/>' +
      '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="475569"/>' +
      '<w:right w:val="single" w:sz="4" w:space="0" w:color="475569"/>' +
      '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="475569"/>' +
      '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="475569"/></w:tblBorders></w:tblPr>';

    const trXml = matris
      .map((row) => {
        const tcs = row
          .map((item) => {
            if (item === "devam") {
              return `<w:tc><w:tcPr><w:vMerge/></w:tcPr>${paragrafXml("", { keepLines: true, keepNext: soruIcinde })}</w:tc>`;
            }
            const { hucre, colspan, rowspan } = item;
            const tcPrParca: string[] = [];
            if (colspan > 1) tcPrParca.push(`<w:gridSpan w:val="${colspan}"/>`);
            if (rowspan > 1) tcPrParca.push('<w:vMerge w:val="restart"/>');
            const tcPr = tcPrParca.length ? `<w:tcPr>${tcPrParca.join("")}</w:tcPr>` : "";
            const thMi = hucre.tagName.toUpperCase() === "TH";
            const maxImg = Math.max(700_000, Math.floor(MAX_SUTUN_GENISLIK_EMU / Math.max(1, azamiSutun / colspan)));
            const hucreParagraflari = this.hucreParagraflari(hucre, { kalin: thMi }, soruIcinde, maxImg);
            return `<w:tc>${tcPr}${hucreParagraflari}</w:tc>`;
          })
          .join("");
        return `<w:tr>${tcs}</w:tr>`;
      })
      .join("");

    return `<w:tbl>${tblPr}<w:tblGrid>${grid}</w:tblGrid>${trXml}</w:tbl>`;
  }

  private hucreParagraflari(el: Element, stil: Stil, soruIcinde: boolean, maxCx: number): string {
    const parcalar = Array.from(el.childNodes);
    const bloklar: string[] = [];
    let satirIciBirikim = "";
    const bosalt = () => {
      if (!satirIciBirikim) return;
      bloklar.push(paragrafXml(satirIciBirikim, { keepLines: true, keepNext: soruIcinde, sonraBosluk: 40 }));
      satirIciBirikim = "";
    };
    for (const child of parcalar) {
      if (child.nodeType === 1 && ["P", "DIV", "LI"].includes((child as Element).tagName.toUpperCase())) {
        bosalt();
        const runs = this.satirIciDonustur(child, stil, maxCx);
        bloklar.push(paragrafXml(runs, { keepLines: true, keepNext: soruIcinde, sonraBosluk: 40 }));
      } else {
        satirIciBirikim += this.satirIciDonustur(child, stil, maxCx);
      }
    }
    bosalt();
    if (bloklar.length === 0) {
      bloklar.push(paragrafXml("", { keepLines: true, keepNext: soruIcinde, sonraBosluk: 40 }));
    }
    return bloklar.join("");
  }

  htmlBloklaraCevir(
    html: string,
    ayar: {
      ilkOnEk?: string;
      solGirinti?: number;
      sonraBosluk?: number;
      cerceve?: boolean;
      keepLines?: boolean;
      keepNext?: boolean;
    } = {},
  ): string[] {
    const temiz = guvenliHtml(html);
    const doc = new DOMParser().parseFromString(temiz, "text/html");
    const bloklar: string[] = [];
    let onEkKullanildi = false;
    let satirIciBirikim = "";

    const ekParagraf = (runs: string) => {
      const onEk = !onEkKullanildi && ayar.ilkOnEk ? ((onEkKullanildi = true), runXml(ayar.ilkOnEk, { kalin: true })) : "";
      bloklar.push(
        paragrafXml(`${onEk}${runs}`, {
          solGirinti: ayar.solGirinti,
          sonraBosluk: ayar.sonraBosluk ?? 60,
          cerceve: ayar.cerceve,
          keepLines: ayar.keepLines,
          keepNext: ayar.keepNext,
        }),
      );
    };

    const bosalt = () => {
      if (!satirIciBirikim) return;
      ekParagraf(satirIciBirikim);
      satirIciBirikim = "";
    };

    const gez = (parent: Node) => {
      for (const child of Array.from(parent.childNodes)) {
        if (child.nodeType === 3) {
          const metin = child.textContent ?? "";
          if (metin.trim() || satirIciBirikim) satirIciBirikim += runXml(metin);
          continue;
        }
        if (child.nodeType !== 1) continue;
        const el = child as Element;
        const tag = el.tagName.toUpperCase();
        if (tag === "TABLE") {
          bosalt();
          if (!onEkKullanildi && ayar.ilkOnEk) ekParagraf("");
          bloklar.push(this.tabloDonustur(el as HTMLTableElement, !!ayar.keepNext));
          continue;
        }
        if (tag === "P" || tag === "DIV" || tag === "LI" || /^H[1-6]$/.test(tag)) {
          bosalt();
          const runs = this.satirIciDonustur(el, {});
          if (runs || !onEkKullanildi) ekParagraf(runs);
          continue;
        }
        if (tag === "UL" || tag === "OL") {
          bosalt();
          gez(el);
          continue;
        }
        satirIciBirikim += this.satirIciDonustur(el, {});
      }
    };

    gez(doc.body);
    bosalt();

    if (bloklar.length === 0 && ayar.ilkOnEk) {
      ekParagraf("");
    }
    return bloklar;
  }
}

function kapakBloklari(s: SinavGirdi, dersAd: string, harf: string): string {
  const k = s.kapak;
  const parcalar: string[] = [];

  for (const u of k.ustSatirlar) {
    parcalar.push(paragrafXml(runXml(u, { kalin: true }, 24), { hiza: "center", sonraBosluk: 40 }));
  }
  parcalar.push(paragrafXml(runXml(dersAd, { kalin: true }, 32), { hiza: "center", onceBosluk: 280, sonraBosluk: 60 }));
  parcalar.push(paragrafXml(runXml(k.sinavAdi, {}, 26), { hiza: "center", sonraBosluk: 40 }));
  parcalar.push(
    paragrafXml(runXml(`Tarih: ${k.tarih}   Süre: ${k.sureDakika} dakika`, {}, 22), { hiza: "center", sonraBosluk: 200 }),
  );
  parcalar.push(
    paragrafXml(runXml(`KİTAPÇIK TÜRÜ: ${harf}`, { kalin: true }, 34), {
      hiza: "center",
      cerceve: true,
      onceBosluk: 120,
      sonraBosluk: 240,
    }),
  );

  // Öğrenci bilgi tablosu
  const ogrenciSatirlari = ["Adı Soyadı:", "Öğrenci No:", "İmza:"]
    .map(
      (etiket) =>
        `<w:tr><w:trPr><w:trHeight w:val="560" w:hRule="atLeast"/></w:trPr>` +
        `<w:tc>${paragrafXml(runXml(etiket, {}, 20), { sonraBosluk: 0 })}</w:tc></w:tr>`,
    )
    .join("");
  parcalar.push(
    '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' +
      '<w:tblBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="000000"/>' +
      '<w:left w:val="single" w:sz="6" w:space="0" w:color="000000"/>' +
      '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/>' +
      '<w:right w:val="single" w:sz="6" w:space="0" w:color="000000"/>' +
      '<w:insideH w:val="single" w:sz="6" w:space="0" w:color="000000"/></w:tblBorders></w:tblPr>' +
      `<w:tblGrid><w:gridCol w:w="9000"/></w:tblGrid>${ogrenciSatirlari}</w:tbl>`,
  );

  const yonergeler = k.yonergeler.map((y) =>
    y.replace(/\{N\}/g, String(s.sikSayisi)).replace(/\{S\}/g, String(k.sureDakika)),
  );
  if (yonergeler.length) {
    parcalar.push(paragrafXml(runXml("", {}, 20), { onceBosluk: 120, sonraBosluk: 40 }));
    for (const y of yonergeler) {
      parcalar.push(paragrafXml(runXml(`• ${y}`, {}, 20), { solGirinti: 280, sonraBosluk: 60 }));
    }
  }

  // Kapak ile sorular arasında bölüm sonu (kapak 1 sütun kalır, sorular sonraki sayfada 2 sütun başlar).
  parcalar.push(
    '<w:p><w:pPr><w:sectPr>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="450" w:footer="450"/>' +
      '<w:cols w:num="1"/>' +
      "</w:sectPr></w:pPr></w:p>",
  );

  return parcalar.join("");
}

function sonParagrafKeepNextKaldir(blokXml: string): string {
  const son = blokXml.lastIndexOf("<w:keepNext/>");
  return son >= 0 ? blokXml.slice(0, son) + blokXml.slice(son + "<w:keepNext/>".length) : blokXml;
}

export async function kitapcikDocx(s: SinavGirdi, dersAd: string, k: Kitapcik): Promise<Uint8Array> {
  const baglam = new DocxBaglam();
  const parcalar: string[] = [kapakBloklari(s, dersAd, k.harf)];

  k.ogeler.forEach((oge, i) => {
    const soru = s.sorular[oge.soruSira];
    const grup = soru.grupAnahtari;
    const oncekiGrup = i > 0 ? s.sorular[k.ogeler[i - 1].soruSira].grupAnahtari : null;

    if (grup !== null && grup !== oncekiGrup) {
      let son = i;
      while (son + 1 < k.ogeler.length && s.sorular[k.ogeler[son + 1].soruSira].grupAnahtari === grup) son++;
      parcalar.push(
        paragrafXml(runXml(grupYonergesi(i + 1, son + 1), { kalin: true }), {
          cerceve: true,
          keepLines: true,
          keepNext: true,
          sonraBosluk: 60,
        }),
      );
      if (soru.grupOrtakHtml) {
        parcalar.push(
          ...baglam.htmlBloklaraCevir(soru.grupOrtakHtml, {
            cerceve: true,
            keepLines: true,
            keepNext: true,
            sonraBosluk: 100,
          }),
        );
      }
    }

    const soruBloklari: string[] = [];
    soruBloklari.push(
      ...baglam.htmlBloklaraCevir(soru.kokHtml, {
        ilkOnEk: `${i + 1}. `,
        keepLines: true,
        keepNext: true,
        sonraBosluk: 50,
      }),
    );

    oge.sikDizilimi.forEach((orij, gosterilen) => {
      const sonSik = gosterilen === oge.sikDizilimi.length - 1;
      const sikBloklari = baglam.htmlBloklaraCevir(soru.secenekler[orij].html, {
        ilkOnEk: `${HARFLER[gosterilen]}) `,
        solGirinti: 240,
        keepLines: true,
        keepNext: !sonSik,
        sonraBosluk: sonSik ? 160 : 35,
      });
      soruBloklari.push(...sikBloklari);
    });

    if (soruBloklari.length > 0) {
      soruBloklari[soruBloklari.length - 1] = sonParagrafKeepNextKaldir(soruBloklari[soruBloklari.length - 1]);
    }
    parcalar.push(...soruBloklari);
  });

  const documentXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    `<w:body>${parcalar.join("")}` +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="450" w:footer="450"/>' +
    '<w:cols w:num="2" w:space="450" w:sep="1"/></w:sectPr>' +
    "</w:body></w:document>";

  const stylesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="Noto Sans" w:hAnsi="Noto Sans" w:cs="Noto Sans"/>' +
    '<w:sz w:val="20"/><w:szCs w:val="20"/>' +
    "</w:rPr></w:rPrDefault></w:docDefaults>" +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
    "</w:styles>";

  const docRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    baglam.gorseller
      .map(
        (g) =>
          `<Relationship Id="${g.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${g.dosyaAdi}"/>`,
      )
      .join("") +
    "</Relationships>";

  const benzersizUzantilar = new Map<string, string>();
  for (const g of baglam.gorseller) benzersizUzantilar.set(g.uzanti, g.icerikTuru);

  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    [...benzersizUzantilar.entries()]
      .map(([ext, mime]) => `<Default Extension="${ext}" ContentType="${mime}"/>`)
      .join("") +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    "</Types>";

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    "</Relationships>";

  const zip = new JSZip();
  zip.file("[Content_Types].xml", contentTypes);
  zip.file("_rels/.rels", rootRels);
  zip.file("word/document.xml", documentXml);
  zip.file("word/styles.xml", stylesXml);
  zip.file("word/_rels/document.xml.rels", docRels);
  for (const g of baglam.gorseller) {
    zip.file(`word/media/${g.dosyaAdi}`, g.baytlar);
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
