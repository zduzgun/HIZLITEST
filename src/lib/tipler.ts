// Ortak veri tipleri. Rust tarafındaki karşılıkları (serde camelCase) bu adları birebir kullanır.

export type Secenek = { html: string; dogru: boolean };

export type Ders = { id: number; ad: string };

export type Konu = { id: number; dersId: number; ad: string };

export type Soru = {
  id: number;
  dersId: number;
  konuId: number | null;
  kokHtml: string;
  secenekler: Secenek[];
  siklariKaristirma: boolean;
  grupId: number | null;
  grupSira: number | null;
  /** soru_grubu tablosundan okunur */
  grupOrtakHtml: string | null;
  /** Bu dersin sınavları içinde en yeni sınav = 1; hiç kullanılmadıysa null */
  sonKullanimSirasi: number | null;
};

export type SoruGirdi = Omit<Soru, "id" | "sonKullanimSirasi" | "grupOrtakHtml"> & {
  id: number | null;
};

export type EvrakSoru = {
  kaynakSoruId: number | null;
  kokHtml: string;
  secenekler: Secenek[];
  siklariKaristirma: boolean;
  grupAnahtari: string | null;
  grupSira: number | null;
  grupOrtakHtml: string | null;
};

/** soruSira: EvrakSoru dizisindeki 0-tabanlı indeks; sikDizilimi[gosterilen] = orijinal indeks */
export type KitapcikOge = { soruSira: number; sikDizilimi: number[]; dogruHarf: string };

export type Kitapcik = { harf: string; ogeler: KitapcikOge[] };

export type KapakAlanlari = {
  ustSatirlar: string[];
  sinavAdi: string;
  tarih: string;
  sureDakika: number;
  yonergeler: string[];
};

export type SinavGirdi = {
  dersId: number;
  ad: string;
  tarih: string;
  sureDakika: number;
  kapak: KapakAlanlari;
  sikSayisi: 4 | 5;
  sorular: EvrakSoru[];
  kitapciklar: Kitapcik[];
};

export type SinavOzet = {
  id: number;
  dersAd: string;
  ad: string;
  tarih: string;
  kitapcikSayisi: number;
  soruSayisi: number;
};

export type SinavKaydi = SinavGirdi & { id: number; dersAd: string; olusturma: string };
