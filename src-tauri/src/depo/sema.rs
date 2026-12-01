//! Şema göçleri. Var olan göç asla değiştirilmez; yeni değişiklik yeni `M::up` olarak eklenir.
use rusqlite_migration::{Migrations, M};

/// Göç sayısı; veritabanının `user_version` değeri. Yeni göç eklenince artırılır.
pub const SURUM: i64 = 2;

pub fn goc() -> Migrations<'static> {
    Migrations::new(vec![
        M::up(
            r#"
CREATE TABLE ders (
  id INTEGER PRIMARY KEY,
  ad TEXT NOT NULL UNIQUE,
  kod TEXT
);
CREATE TABLE konu (
  id INTEGER PRIMARY KEY,
  ders_id INTEGER NOT NULL REFERENCES ders(id) ON DELETE CASCADE,
  ad TEXT NOT NULL,
  UNIQUE (ders_id, ad)
);
CREATE TABLE soru_grubu (
  id INTEGER PRIMARY KEY,
  ders_id INTEGER NOT NULL REFERENCES ders(id) ON DELETE CASCADE,
  ortak_html TEXT NOT NULL
);
CREATE TABLE soru (
  id INTEGER PRIMARY KEY,
  ders_id INTEGER NOT NULL REFERENCES ders(id) ON DELETE CASCADE,
  konu_id INTEGER REFERENCES konu(id) ON DELETE SET NULL,
  kok_html TEXT NOT NULL,
  sik_sayisi INTEGER NOT NULL CHECK (sik_sayisi IN (4, 5)),
  siklari_karistirma INTEGER NOT NULL DEFAULT 1,
  grup_id INTEGER REFERENCES soru_grubu(id) ON DELETE SET NULL,
  grup_sira INTEGER,
  olusturma TEXT NOT NULL DEFAULT (datetime('now')),
  guncelleme TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX soru_ders ON soru(ders_id);
CREATE TABLE secenek (
  soru_id INTEGER NOT NULL REFERENCES soru(id) ON DELETE CASCADE,
  sira INTEGER NOT NULL,
  html TEXT NOT NULL,
  dogru INTEGER NOT NULL,
  PRIMARY KEY (soru_id, sira)
);
CREATE TABLE sinav (
  id INTEGER PRIMARY KEY,
  ders_id INTEGER NOT NULL REFERENCES ders(id),
  ad TEXT NOT NULL,
  tarih TEXT NOT NULL,
  sure_dakika INTEGER NOT NULL,
  kapak_json TEXT NOT NULL,
  sik_sayisi INTEGER NOT NULL CHECK (sik_sayisi IN (4, 5)),
  olusturma TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE sinav_soru (
  sinav_id INTEGER NOT NULL REFERENCES sinav(id) ON DELETE CASCADE,
  sira INTEGER NOT NULL,
  kaynak_soru_id INTEGER REFERENCES soru(id) ON DELETE SET NULL,
  kok_html TEXT NOT NULL,
  secenekler_json TEXT NOT NULL,
  siklari_karistirma INTEGER NOT NULL,
  grup_anahtari TEXT,
  grup_sira INTEGER,
  grup_ortak_html TEXT,
  PRIMARY KEY (sinav_id, sira)
);
CREATE INDEX sinav_soru_kaynak ON sinav_soru(kaynak_soru_id);
CREATE TABLE kitapcik (
  sinav_id INTEGER NOT NULL REFERENCES sinav(id) ON DELETE CASCADE,
  harf TEXT NOT NULL CHECK (harf IN ('A', 'B', 'C', 'D', 'E')),
  PRIMARY KEY (sinav_id, harf)
);
CREATE TABLE kitapcik_soru (
  sinav_id INTEGER NOT NULL,
  harf TEXT NOT NULL,
  sira INTEGER NOT NULL,
  soru_sira INTEGER NOT NULL,
  sik_dizilimi_json TEXT NOT NULL,
  dogru_harf TEXT NOT NULL,
  PRIMARY KEY (sinav_id, harf, sira),
  FOREIGN KEY (sinav_id, harf) REFERENCES kitapcik(sinav_id, harf) ON DELETE CASCADE
);
CREATE TABLE ayar (
  anahtar TEXT PRIMARY KEY,
  deger TEXT NOT NULL
);
"#,
        ),
        // 2: sınav, ders adını kayıt anındaki haliyle saklar (ders sonradan yeniden adlandırılabilir).
        M::up(
            r#"
ALTER TABLE sinav ADD COLUMN ders_ad TEXT;
UPDATE sinav SET ders_ad = (SELECT ad FROM ders WHERE ders.id = sinav.ders_id);
"#,
        ),
    ])
}

#[cfg(test)]
mod tests {
    #[test]
    fn goc_gecerli() {
        assert!(super::goc().validate().is_ok());
    }

    #[test]
    fn surum_goc_sayisiyla_ayni() {
        let mut c = rusqlite::Connection::open_in_memory().unwrap();
        super::goc().to_latest(&mut c).unwrap();
        let v: i64 = c.pragma_query_value(None, "user_version", |r| r.get(0)).unwrap();
        assert_eq!(v, super::SURUM);
    }
}
