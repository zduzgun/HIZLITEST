use rusqlite::OptionalExtension;

use super::tipler::KapakAlanlari;
use super::{Depo, Sonuc};

const KAPAK: &str = "kapak";

/// Diş Hekimliği 1-2 için varsayılan kapak. {N} şık sayısı, {S} süre (dakika) ile doldurulur.
pub fn varsayilan_kapak() -> KapakAlanlari {
    KapakAlanlari {
        ust_satirlar: vec!["T.C.".into(), "GİRESUN ÜNİVERSİTESİ".into(), "DİŞ HEKİMLİĞİ FAKÜLTESİ".into()],
        sinav_adi: String::new(),
        tarih: String::new(),
        sure_dakika: 60,
        yonergeler: vec![
            "Kitapçık türünüzü cevap kâğıdına işaretleyiniz.".into(),
            "Her sorunun {N} seçeneği vardır, yalnız biri doğrudur.".into(),
            "Cevaplarınızı cevap kâğıdına kurşun kalemle işaretleyiniz.".into(),
            "Sınav süresi {S} dakikadır.".into(),
        ],
    }
}

impl Depo {
    pub fn ayar_getir(&self) -> Sonuc<KapakAlanlari> {
        match self.ayar_oku(KAPAK)? {
            Some(json) => Ok(serde_json::from_str(&json)?),
            None => Ok(varsayilan_kapak()),
        }
    }

    pub fn ayar_kaydet(&self, k: &KapakAlanlari) -> Sonuc<()> {
        self.ayar_yaz(KAPAK, &serde_json::to_string(k)?)
    }

    pub(crate) fn ayar_oku(&self, anahtar: &str) -> Sonuc<Option<String>> {
        Ok(self
            .conn
            .query_row("SELECT deger FROM ayar WHERE anahtar = ?1", [anahtar], |r| r.get(0))
            .optional()?)
    }

    pub(crate) fn ayar_yaz(&self, anahtar: &str, deger: &str) -> Sonuc<()> {
        self.conn.execute(
            "INSERT INTO ayar (anahtar, deger) VALUES (?1, ?2)
             ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger",
            (anahtar, deger),
        )?;
        Ok(())
    }
}
