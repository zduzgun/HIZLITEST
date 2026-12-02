use std::collections::HashMap;

use super::tipler::{Secenek, Soru, SoruGirdi};
use super::{Depo, DepoHata, Sonuc};

/// Soru şık kuralları: 4 ya da 5 şık, tam olarak bir doğru.
pub(crate) fn siklari_dogrula(secenekler: &[Secenek]) -> Sonuc<()> {
    if !(4..=5).contains(&secenekler.len()) {
        return Err(DepoHata::SikSayisi);
    }
    if secenekler.iter().filter(|s| s.dogru).count() != 1 {
        return Err(DepoHata::DogruSikSayisi);
    }
    Ok(())
}

impl Depo {
    pub fn soru_listele(&self, ders_id: i64, sik_sayisi: Option<u8>) -> Sonuc<Vec<Soru>> {
        let son_kullanim = self.son_kullanim_siralari(ders_id)?;
        let mut st = self.conn.prepare(
            "SELECT s.id, s.ders_id, s.konu_id, s.kok_html, s.siklari_karistirma, s.grup_id, s.grup_sira, g.ortak_html
             FROM soru s LEFT JOIN soru_grubu g ON g.id = s.grup_id
             WHERE s.ders_id = ?1 AND (?2 IS NULL OR s.sik_sayisi = ?2)
             ORDER BY s.id",
        )?;
        let satirlar = st.query_map((ders_id, sik_sayisi), |r| {
            Ok(Soru {
                id: r.get(0)?,
                ders_id: r.get(1)?,
                konu_id: r.get(2)?,
                kok_html: r.get(3)?,
                secenekler: Vec::new(),
                siklari_karistirma: r.get(4)?,
                grup_id: r.get(5)?,
                grup_sira: r.get(6)?,
                grup_ortak_html: r.get(7)?,
                son_kullanim_sirasi: None,
            })
        })?;
        let mut sorular: Vec<Soru> = satirlar.collect::<Result<_, _>>()?;

        let mut siklar: HashMap<i64, Vec<Secenek>> = HashMap::new();
        let mut st = self.conn.prepare(
            "SELECT c.soru_id, c.html, c.dogru FROM secenek c JOIN soru s ON s.id = c.soru_id
             WHERE s.ders_id = ?1 ORDER BY c.soru_id, c.sira",
        )?;
        let mut satir = st.query([ders_id])?;
        while let Some(r) = satir.next()? {
            siklar.entry(r.get(0)?).or_default().push(Secenek { html: r.get(1)?, dogru: r.get(2)? });
        }
        for s in &mut sorular {
            s.secenekler = siklar.remove(&s.id).unwrap_or_default();
            s.son_kullanim_sirasi = son_kullanim.get(&s.id).copied();
        }
        Ok(sorular)
    }

    /// Soru kimliği -> bu dersin sınavları içinde soruyu kullanan en yeni sınavın sırası (en yeni = 1).
    fn son_kullanim_siralari(&self, ders_id: i64) -> Sonuc<HashMap<i64, i64>> {
        let mut st = self.conn.prepare(
            "WITH sira AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id DESC) AS r FROM sinav WHERE ders_id = ?1)
             SELECT ss.kaynak_soru_id, MIN(sira.r) FROM sinav_soru ss JOIN sira ON sira.id = ss.sinav_id
             WHERE ss.kaynak_soru_id IS NOT NULL GROUP BY ss.kaynak_soru_id",
        )?;
        let satirlar = st.query_map([ders_id], |r| Ok((r.get(0)?, r.get(1)?)))?;
        Ok(satirlar.collect::<Result<_, _>>()?)
    }

    pub fn soru_kaydet(&self, g: &SoruGirdi) -> Sonuc<i64> {
        let tx = self.conn.unchecked_transaction()?;
        let id = soru_yaz(&tx, g)?;
        tx.commit()?;
        Ok(id)
    }

    /// Hepsi tek işlemde yazılır; biri geçersizse hiçbiri yazılmaz.
    pub fn soru_toplu_kaydet(&self, girdiler: &[SoruGirdi]) -> Sonuc<Vec<i64>> {
        self.soru_toplu_kaydet_gruplu(girdiler, &[])
    }

    pub fn soru_sil(&self, id: i64) -> Sonuc<()> {
        self.conn.execute("DELETE FROM soru WHERE id = ?1", [id])?;
        Ok(())
    }

    /// Seçilen soruları tek işlemde siler; etkilenen soru sayısını döner.
    /// Daha önce kaydedilmiş sınavlar etkilenmez (`kaynak_soru_id` NULL olur).
    pub fn soru_toplu_sil(&self, idler: &[i64]) -> Sonuc<usize> {
        if idler.is_empty() {
            return Ok(0);
        }
        let tx = self.conn.unchecked_transaction()?;
        let mut silinen = 0usize;
        for &id in idler {
            silinen += tx.execute("DELETE FROM soru WHERE id = ?1", [id])?;
        }
        tx.execute(
            "DELETE FROM soru_grubu WHERE NOT EXISTS (SELECT 1 FROM soru WHERE soru.grup_id = soru_grubu.id)",
            [],
        )?;
        tx.commit()?;
        Ok(silinen)
    }
}

pub(crate) fn soru_yaz(tx: &rusqlite::Transaction<'_>, g: &SoruGirdi) -> Sonuc<i64> {
    {
        siklari_dogrula(&g.secenekler)?;
        let sik_sayisi = g.secenekler.len() as i64;
        let id = match g.id {
            None => {
                tx.execute(
                    "INSERT INTO soru (ders_id, konu_id, kok_html, sik_sayisi, siklari_karistirma, grup_id, grup_sira)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                    (g.ders_id, g.konu_id, &g.kok_html, sik_sayisi, g.siklari_karistirma, g.grup_id, g.grup_sira),
                )?;
                tx.last_insert_rowid()
            }
            Some(id) => {
                let degisen = tx.execute(
                    "UPDATE soru SET ders_id = ?2, konu_id = ?3, kok_html = ?4, sik_sayisi = ?5,
                       siklari_karistirma = ?6, grup_id = ?7, grup_sira = ?8, guncelleme = datetime('now')
                     WHERE id = ?1",
                    (id, g.ders_id, g.konu_id, &g.kok_html, sik_sayisi, g.siklari_karistirma, g.grup_id, g.grup_sira),
                )?;
                if degisen == 0 {
                    return Err(DepoHata::Bulunamadi);
                }
                tx.execute("DELETE FROM secenek WHERE soru_id = ?1", [id])?;
                id
            }
        };
        for (sira, s) in g.secenekler.iter().enumerate() {
            tx.execute(
                "INSERT INTO secenek (soru_id, sira, html, dogru) VALUES (?1, ?2, ?3, ?4)",
                (id, sira as i64, &s.html, s.dogru),
            )?;
        }
        Ok(id)
    }
}
