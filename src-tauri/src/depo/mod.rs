//! SQLite veri katmanı. Ekran veritabanına yalnız bu modülün yöntemleri üzerinden ulaşır.
mod ayar;
mod ders;
mod grup;
mod sema;
mod sinav;
mod soru;
pub mod tipler;
pub mod yedek;

#[cfg(test)]
mod testler;

use rusqlite::Connection;
use std::path::Path;

pub use ayar::varsayilan_kapak;

pub const HARFLER: [&str; 5] = ["A", "B", "C", "D", "E"];

#[derive(Debug, thiserror::Error)]
pub enum DepoHata {
    #[error("Her soruda tam olarak bir doğru şık olmalı.")]
    DogruSikSayisi,
    #[error("Soru 4 ya da 5 şıklı olmalı.")]
    SikSayisi,
    #[error("Ad boş olamaz.")]
    BosAd,
    #[error("Bu adla bir kayıt zaten var.")]
    AyniAd,
    #[error("Kitapçık kaydı tutarsız: {0}")]
    GecersizKitapcik(String),
    #[error("Grup kurulamadı: {0}")]
    GecersizGrup(String),
    #[error("Yedek geri yüklenemedi: {0}")]
    GecersizYedek(String),
    #[error("Kayıt bulunamadı.")]
    Bulunamadi,
    #[error("Veritabanı hatası: {0}")]
    Veritabani(#[from] rusqlite::Error),
    #[error("Veritabanı şeması güncellenemedi: {0}")]
    Sema(#[from] rusqlite_migration::Error),
    #[error("Kayıt biçimi bozuk: {0}")]
    Json(#[from] serde_json::Error),
}

pub type Sonuc<T> = Result<T, DepoHata>;

/// Benzersizlik kısıtı ihlalini Türkçe `AyniAd` hatasına çevirir.
pub(crate) fn ad_hatasi(e: rusqlite::Error) -> DepoHata {
    match &e {
        rusqlite::Error::SqliteFailure(f, _) if f.extended_code == rusqlite::ffi::SQLITE_CONSTRAINT_UNIQUE => DepoHata::AyniAd,
        _ => DepoHata::Veritabani(e),
    }
}

pub struct Depo {
    pub(crate) conn: Connection,
}

impl Depo {
    pub fn ac(yol: &Path) -> Sonuc<Depo> {
        Self::hazirla(Connection::open(yol)?)
    }

    pub fn bellekte() -> Sonuc<Depo> {
        Self::hazirla(Connection::open_in_memory()?)
    }

    fn hazirla(mut conn: Connection) -> Sonuc<Depo> {
        conn.pragma_update(None, "foreign_keys", "ON")?;
        sema::goc().to_latest(&mut conn)?;
        Ok(Depo { conn })
    }
}
