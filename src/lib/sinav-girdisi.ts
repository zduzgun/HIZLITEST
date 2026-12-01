// Sınav hazırlama formundan kaydedilecek sınav girdisini kurar: kapak, evrak soruları ve kitapçıklar.
import { HARFLER, kitapciklariDerle } from "./kitapcik";
import type { UretecFabrikasi } from "./kitapcik";
import type { EvrakSoru, KapakAlanlari, SinavGirdi, Soru } from "./tipler";

/** "2026-12-15" -> "15.12.2026" */
const turkceTarih = (iso: string) => iso.split("-").reverse().join(".");

/** Havuzdaki soru, sınava kopyalanacak evrak sorusu olur; grup kimliği kitapçıkta grup anahtarına döner. */
export function evrakSorusu(s: Soru): EvrakSoru {
  return {
    kaynakSoruId: s.id,
    kokHtml: s.kokHtml,
    secenekler: s.secenekler,
    siklariKaristirma: s.siklariKaristirma,
    grupAnahtari: s.grupId === null ? null : `g${s.grupId}`,
    grupSira: s.grupSira,
    grupOrtakHtml: s.grupOrtakHtml,
  };
}

export type SinavFormu = {
  dersId: number;
  sinavAdi: string;
  /** ISO tarih (YYYY-AA-GG). */
  tarih: string;
  sureDakika: number;
  varsayilanKapak: KapakAlanlari;
  sikSayisi: 4 | 5;
  /** Havuz sırasıyla seçilen sorular. */
  secilenSorular: Soru[];
  kitapcikSayisi: number;
};

export function sinavGirdisiHazirla(f: SinavFormu, rastgeleUret?: UretecFabrikasi): SinavGirdi {
  const ad = f.sinavAdi.trim();
  const sorular = f.secilenSorular.map(evrakSorusu);
  return {
    dersId: f.dersId,
    ad,
    tarih: f.tarih,
    sureDakika: f.sureDakika,
    kapak: { ...f.varsayilanKapak, sinavAdi: ad, tarih: turkceTarih(f.tarih), sureDakika: f.sureDakika },
    sikSayisi: f.sikSayisi,
    sorular,
    kitapciklar: kitapciklariDerle(sorular, [...HARFLER.slice(0, f.kitapcikSayisi)], rastgeleUret),
  };
}
