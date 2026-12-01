//! Yedekleme: havuz ve sınavlar tek bir `.hizlitest` dosyasına (SQLite) alınır, başka bilgisayarda geri yüklenir.
use std::path::{Path, PathBuf};

use rusqlite::backup::Progress;
use rusqlite::{Connection, OpenFlags, OptionalExtension, MAIN_DB};

use super::sema::{goc, SURUM};
use super::tipler::{YedekDurumu, YedekOzeti};
use super::{Depo, DepoHata, Sonuc};

const SON_YEDEK: &str = "son_yedek";
const ZORUNLU_TABLOLAR: [&str; 4] = ["ders", "soru", "secenek", "sinav"];

fn gecersiz(neden: impl Into<String>) -> DepoHata {
    DepoHata::GecersizYedek(neden.into())
}

/// Dosyanın bu sürümün açabileceği bir HIZLITEST yedeği olduğunu doğrular ve içeriğini özetler.
/// Dosyaya yazmaz (salt okunur açılır).
pub fn yedek_ozeti(kaynak: &Path) -> Sonuc<YedekOzeti> {
    if !kaynak.is_file() {
        return Err(gecersiz("dosya bulunamadı"));
    }
    let c = Connection::open_with_flags(kaynak, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|_| gecersiz("dosya açılamadı"))?;
    let surum: i64 = c
        .pragma_query_value(None, "user_version", |r| r.get(0))
        .map_err(|_| gecersiz("dosya bir HIZLITEST yedeği değil"))?;
    for tablo in ZORUNLU_TABLOLAR {
        let var: Option<i64> = c
            .query_row("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1", [tablo], |r| r.get(0))
            .optional()
            .map_err(|_| gecersiz("dosya bir HIZLITEST yedeği değil"))?;
        if var.is_none() {
            return Err(gecersiz("dosya bir HIZLITEST yedeği değil"));
        }
    }
    if surum < 1 {
        return Err(gecersiz("dosya bir HIZLITEST yedeği değil"));
    }
    if surum > SURUM {
        return Err(gecersiz("yedek programın daha yeni bir sürümüyle alınmış; önce programı güncelleyin"));
    }
    let say = |tablo: &str| -> Sonuc<i64> {
        c.query_row(&format!("SELECT COUNT(*) FROM {tablo}"), [], |r| r.get(0))
            .map_err(|_| gecersiz("yedek okunamadı"))
    };
    Ok(YedekOzeti { ders_sayisi: say("ders")?, soru_sayisi: say("soru")?, sinav_sayisi: say("sinav")?, sema_surumu: surum })
}

impl Depo {
    /// Açık veritabanının tutarlı bir kopyasını `hedef`e yazar ve son yedek zamanını kaydeder.
    pub fn yedek_al(&self, hedef: &Path) -> Sonuc<()> {
        self.ham_yedek(hedef)?;
        self.conn.execute(
            "INSERT INTO ayar (anahtar, deger) VALUES (?1, datetime('now'))
             ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger",
            [SON_YEDEK],
        )?;
        Ok(())
    }

    fn ham_yedek(&self, hedef: &Path) -> Sonuc<()> {
        if hedef.exists() {
            std::fs::remove_file(hedef).map_err(|e| gecersiz(format!("hedef dosya değiştirilemedi: {e}")))?;
        }
        self.conn.backup(MAIN_DB, hedef, None::<fn(Progress)>)?;
        Ok(())
    }

    /// Açılış hatırlatması için: son yedek, soru sayısı ve en eski sorunun zamanı.
    pub fn yedek_durumu(&self) -> Sonuc<YedekDurumu> {
        let (soru_sayisi, en_eski_soru): (i64, Option<String>) =
            self.conn.query_row("SELECT COUNT(*), MIN(olusturma) FROM soru", [], |r| Ok((r.get(0)?, r.get(1)?)))?;
        Ok(YedekDurumu { son_yedek: self.son_yedek()?, soru_sayisi, en_eski_soru })
    }

    /// Son yedeğin UTC zamanı ("YYYY-MM-DD HH:MM:SS"); hiç yedek alınmadıysa None.
    pub fn son_yedek(&self) -> Sonuc<Option<String>> {
        Ok(self
            .conn
            .query_row("SELECT deger FROM ayar WHERE anahtar = ?1", [SON_YEDEK], |r| r.get(0))
            .optional()?)
    }

    /// Yedeği doğrular, mevcut verinin güvenlik yedeğini alır, sonra geri yükler ve şemayı günceller.
    /// Döndürdüğü yol güvenlik yedeğidir. Doğrulama ya da güvenlik yedeği başarısızsa veri değişmez.
    pub fn geri_yukle(&mut self, kaynak: &Path, guvenlik_klasoru: &Path) -> Sonuc<PathBuf> {
        yedek_ozeti(kaynak)?;
        std::fs::create_dir_all(guvenlik_klasoru).map_err(|e| gecersiz(format!("güvenlik yedeği klasörü açılamadı: {e}")))?;
        let damga: String = self.conn.query_row("SELECT strftime('%Y%m%d-%H%M%S', 'now')", [], |r| r.get(0))?;
        let guvenlik = guvenlik_klasoru.join(format!("once-geri-yukleme-{damga}.hizlitest"));
        self.ham_yedek(&guvenlik)?;
        self.conn.restore(MAIN_DB, kaynak, None::<fn(Progress)>)?;
        self.conn.pragma_update(None, "foreign_keys", "ON")?;
        goc().to_latest(&mut self.conn)?;
        Ok(guvenlik)
    }
}
