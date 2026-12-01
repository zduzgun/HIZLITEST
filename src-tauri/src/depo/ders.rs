use super::tipler::{Ders, Konu};
use super::{ad_hatasi, Depo, DepoHata, Sonuc};

fn temiz_ad(ad: &str) -> Sonuc<String> {
    let ad = ad.trim();
    if ad.is_empty() {
        return Err(DepoHata::BosAd);
    }
    Ok(ad.to_string())
}

impl Depo {
    pub fn ders_listele(&self) -> Sonuc<Vec<Ders>> {
        let mut st = self.conn.prepare("SELECT id, ad FROM ders ORDER BY ad COLLATE NOCASE, id")?;
        let satirlar = st.query_map([], |r| Ok(Ders { id: r.get(0)?, ad: r.get(1)? }))?;
        Ok(satirlar.collect::<Result<_, _>>()?)
    }

    pub fn ders_ekle(&self, ad: &str) -> Sonuc<Ders> {
        let ad = temiz_ad(ad)?;
        self.conn.execute("INSERT INTO ders (ad) VALUES (?1)", [&ad]).map_err(ad_hatasi)?;
        Ok(Ders { id: self.conn.last_insert_rowid(), ad })
    }

    pub fn konu_listele(&self, ders_id: i64) -> Sonuc<Vec<Konu>> {
        let mut st = self
            .conn
            .prepare("SELECT id, ders_id, ad FROM konu WHERE ders_id = ?1 ORDER BY ad COLLATE NOCASE, id")?;
        let satirlar = st.query_map([ders_id], |r| Ok(Konu { id: r.get(0)?, ders_id: r.get(1)?, ad: r.get(2)? }))?;
        Ok(satirlar.collect::<Result<_, _>>()?)
    }

    pub fn konu_ekle(&self, ders_id: i64, ad: &str) -> Sonuc<Konu> {
        let ad = temiz_ad(ad)?;
        self.conn.execute("INSERT INTO konu (ders_id, ad) VALUES (?1, ?2)", (ders_id, &ad)).map_err(ad_hatasi)?;
        Ok(Konu { id: self.conn.last_insert_rowid(), ders_id, ad })
    }

    pub fn ders_yeniden_adlandir(&self, id: i64, ad: &str) -> Sonuc<()> {
        let ad = temiz_ad(ad)?;
        let degisen = self.conn.execute("UPDATE ders SET ad = ?2 WHERE id = ?1", (id, &ad)).map_err(ad_hatasi)?;
        if degisen == 0 { Err(DepoHata::Bulunamadi) } else { Ok(()) }
    }

    pub fn konu_yeniden_adlandir(&self, id: i64, ad: &str) -> Sonuc<()> {
        let ad = temiz_ad(ad)?;
        let degisen = self.conn.execute("UPDATE konu SET ad = ?2 WHERE id = ?1", (id, &ad)).map_err(ad_hatasi)?;
        if degisen == 0 { Err(DepoHata::Bulunamadi) } else { Ok(()) }
    }
}
