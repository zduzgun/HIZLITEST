use std::collections::HashSet;

use super::soru::siklari_dogrula;
use super::tipler::{EvrakSoru, Kitapcik, KitapcikOge, SinavGirdi, SinavKaydi, SinavOzet};
use super::{Depo, DepoHata, HARFLER, Sonuc};

fn tutarsiz(neden: impl Into<String>) -> DepoHata {
    DepoHata::GecersizKitapcik(neden.into())
}

fn permutasyon_mu(dizi: &[usize], n: usize) -> bool {
    let mut gorulen = vec![false; n];
    dizi.len() == n && dizi.iter().all(|&i| i < n && !std::mem::replace(&mut gorulen[i], true))
}

/// Sınav girdisinin kendi içinde tutarlı olduğunu denetler; kayıt bundan sonra değişmez sayılır.
fn dogrula(g: &SinavGirdi) -> Sonuc<()> {
    let n = g.sorular.len();
    if n == 0 {
        return Err(tutarsiz("sınavda soru yok"));
    }
    if !(4..=5).contains(&g.sik_sayisi) {
        return Err(tutarsiz("şık sayısı 4 ya da 5 olmalı"));
    }
    for (i, s) in g.sorular.iter().enumerate() {
        if s.secenekler.len() != g.sik_sayisi as usize {
            return Err(tutarsiz(format!("{}. sorunun şık sayısı sınavınkiyle aynı değil", i + 1)));
        }
        siklari_dogrula(&s.secenekler).map_err(|e| tutarsiz(format!("{}. soru: {e}", i + 1)))?;
    }
    if g.kitapciklar.is_empty() || g.kitapciklar.len() > HARFLER.len() {
        return Err(tutarsiz("kitapçık sayısı 1 ile 5 arasında olmalı"));
    }
    let mut harfler = HashSet::new();
    for k in &g.kitapciklar {
        if !HARFLER.contains(&k.harf.as_str()) || !harfler.insert(k.harf.as_str()) {
            return Err(tutarsiz(format!("geçersiz ya da tekrar eden kitapçık harfi: {}", k.harf)));
        }
        let siralar: Vec<usize> = k.ogeler.iter().map(|o| o.soru_sira).collect();
        if !permutasyon_mu(&siralar, n) {
            return Err(tutarsiz(format!("{} kitapçığının soru sırası eksik ya da tekrarlı", k.harf)));
        }
        for (j, o) in k.ogeler.iter().enumerate() {
            let soru = &g.sorular[o.soru_sira];
            if !permutasyon_mu(&o.sik_dizilimi, soru.secenekler.len()) {
                return Err(tutarsiz(format!("{} kitapçığı {}. soru: şık dizilimi bozuk", k.harf, j + 1)));
            }
            let gosterilen = o.sik_dizilimi.iter().position(|&orij| soru.secenekler[orij].dogru).unwrap();
            if o.dogru_harf != HARFLER[gosterilen] {
                return Err(tutarsiz(format!("{} kitapçığı {}. soru: cevap anahtarı yanlış", k.harf, j + 1)));
            }
        }
    }
    Ok(())
}

impl Depo {
    pub fn sinav_kaydet(&self, g: &SinavGirdi) -> Sonuc<i64> {
        dogrula(g)?;
        let tx = self.conn.unchecked_transaction()?;
        tx.execute(
            "INSERT INTO sinav (ders_id, ad, tarih, sure_dakika, kapak_json, sik_sayisi, ders_ad)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, (SELECT ad FROM ders WHERE id = ?1))",
            (g.ders_id, &g.ad, &g.tarih, g.sure_dakika, serde_json::to_string(&g.kapak)?, g.sik_sayisi),
        )?;
        let id = tx.last_insert_rowid();
        for (sira, s) in g.sorular.iter().enumerate() {
            tx.execute(
                "INSERT INTO sinav_soru (sinav_id, sira, kaynak_soru_id, kok_html, secenekler_json, siklari_karistirma,
                   grup_anahtari, grup_sira, grup_ortak_html) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                (
                    id,
                    sira as i64,
                    s.kaynak_soru_id,
                    &s.kok_html,
                    serde_json::to_string(&s.secenekler)?,
                    s.siklari_karistirma,
                    &s.grup_anahtari,
                    s.grup_sira,
                    &s.grup_ortak_html,
                ),
            )?;
        }
        for k in &g.kitapciklar {
            tx.execute("INSERT INTO kitapcik (sinav_id, harf) VALUES (?1, ?2)", (id, &k.harf))?;
            for (sira, o) in k.ogeler.iter().enumerate() {
                tx.execute(
                    "INSERT INTO kitapcik_soru (sinav_id, harf, sira, soru_sira, sik_dizilimi_json, dogru_harf)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    (id, &k.harf, sira as i64, o.soru_sira as i64, serde_json::to_string(&o.sik_dizilimi)?, &o.dogru_harf),
                )?;
            }
        }
        tx.commit()?;
        Ok(id)
    }

    pub fn sinav_listele(&self) -> Sonuc<Vec<SinavOzet>> {
        let mut st = self.conn.prepare(
            "SELECT s.id, COALESCE(s.ders_ad, d.ad), s.ad, s.tarih,
               (SELECT COUNT(*) FROM kitapcik k WHERE k.sinav_id = s.id),
               (SELECT COUNT(*) FROM sinav_soru q WHERE q.sinav_id = s.id)
             FROM sinav s JOIN ders d ON d.id = s.ders_id ORDER BY s.id DESC",
        )?;
        let satirlar = st.query_map([], |r| {
            Ok(SinavOzet {
                id: r.get(0)?,
                ders_ad: r.get(1)?,
                ad: r.get(2)?,
                tarih: r.get(3)?,
                kitapcik_sayisi: r.get(4)?,
                soru_sayisi: r.get(5)?,
            })
        })?;
        Ok(satirlar.collect::<Result<_, _>>()?)
    }

    pub fn sinav_getir(&self, id: i64) -> Sonuc<SinavKaydi> {
        let (ders_id, ders_ad, ad, tarih, sure_dakika, kapak_json, sik_sayisi, olusturma): (
            i64, String, String, String, i64, String, u8, String,
        ) = self
            .conn
            .query_row(
                "SELECT s.ders_id, COALESCE(s.ders_ad, d.ad), s.ad, s.tarih, s.sure_dakika, s.kapak_json, s.sik_sayisi, s.olusturma
                 FROM sinav s JOIN ders d ON d.id = s.ders_id WHERE s.id = ?1",
                [id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?)),
            )
            .map_err(|e| match e {
                rusqlite::Error::QueryReturnedNoRows => DepoHata::Bulunamadi,
                e => e.into(),
            })?;

        let sorular = self.sinav_sorularini_oku(id)?;
        let kitapciklar = self.sinav_kitapciklarini_oku(id)?;
        Ok(SinavKaydi {
            girdi: SinavGirdi {
                ders_id,
                ad,
                tarih,
                sure_dakika,
                kapak: serde_json::from_str(&kapak_json)?,
                sik_sayisi,
                sorular,
                kitapciklar,
            },
            id,
            ders_ad,
            olusturma,
        })
    }

    fn sinav_sorularini_oku(&self, id: i64) -> Sonuc<Vec<EvrakSoru>> {
        let mut st = self.conn.prepare(
            "SELECT kaynak_soru_id, kok_html, secenekler_json, siklari_karistirma, grup_anahtari, grup_sira, grup_ortak_html
             FROM sinav_soru WHERE sinav_id = ?1 ORDER BY sira",
        )?;
        let mut sorular = Vec::new();
        let mut satir = st.query([id])?;
        while let Some(r) = satir.next()? {
            let secenekler_json: String = r.get(2)?;
            sorular.push(EvrakSoru {
                kaynak_soru_id: r.get(0)?,
                kok_html: r.get(1)?,
                secenekler: serde_json::from_str(&secenekler_json)?,
                siklari_karistirma: r.get(3)?,
                grup_anahtari: r.get(4)?,
                grup_sira: r.get(5)?,
                grup_ortak_html: r.get(6)?,
            });
        }
        Ok(sorular)
    }

    fn sinav_kitapciklarini_oku(&self, id: i64) -> Sonuc<Vec<Kitapcik>> {
        let mut kitapciklar: Vec<Kitapcik> = Vec::new();
        let mut st = self.conn.prepare(
            "SELECT harf, soru_sira, sik_dizilimi_json, dogru_harf FROM kitapcik_soru
             WHERE sinav_id = ?1 ORDER BY harf, sira",
        )?;
        let mut satir = st.query([id])?;
        while let Some(r) = satir.next()? {
            let harf: String = r.get(0)?;
            let dizilim_json: String = r.get(2)?;
            let oge = KitapcikOge {
                soru_sira: r.get::<_, i64>(1)? as usize,
                sik_dizilimi: serde_json::from_str(&dizilim_json)?,
                dogru_harf: r.get(3)?,
            };
            match kitapciklar.last_mut() {
                Some(k) if k.harf == harf => k.ogeler.push(oge),
                _ => kitapciklar.push(Kitapcik { harf, ogeler: vec![oge] }),
            }
        }
        Ok(kitapciklar)
    }
}
