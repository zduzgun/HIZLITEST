//! Ortak metne ya da şekle bağlı soru grupları (nadir kullanılır).
use std::collections::HashSet;

use rusqlite::Transaction;

use super::soru::soru_yaz;
use super::tipler::{GrupTanimi, SoruGirdi};
use super::{Depo, DepoHata, Sonuc};

fn gecersiz(neden: &str) -> DepoHata {
    DepoHata::GecersizGrup(neden.to_string())
}

/// HTML'de metin ya da resim/tablo var mı?
fn bos_html(html: &str) -> bool {
    let govde = html.to_ascii_lowercase();
    if govde.contains("<img") || govde.contains("<table") {
        return false;
    }
    let mut metin = String::new();
    let mut etikette = false;
    for c in html.chars() {
        match c {
            '<' => etikette = true,
            '>' => etikette = false,
            _ if !etikette => metin.push(c),
            _ => {}
        }
    }
    metin.replace("&nbsp;", " ").trim().is_empty()
}

impl Depo {
    /// Soruları verilen sırayla tek grupta toplar ve ortak metni grubun başına bağlar.
    pub fn grup_olustur(&self, ders_id: i64, ortak_html: &str, soru_idler: &[i64]) -> Sonuc<i64> {
        let tx = self.conn.unchecked_transaction()?;
        let grup = grup_yaz(&tx, ders_id, ortak_html, soru_idler)?;
        tx.commit()?;
        Ok(grup)
    }

    /// Soruları ve gruplarını tek işlemde yazar; bir grup kurulamazsa hiçbir soru yazılmaz.
    pub fn soru_toplu_kaydet_gruplu(&self, girdiler: &[SoruGirdi], gruplar: &[GrupTanimi]) -> Sonuc<Vec<i64>> {
        let tx = self.conn.unchecked_transaction()?;
        let idler = girdiler.iter().map(|g| soru_yaz(&tx, g)).collect::<Sonuc<Vec<_>>>()?;
        for g in gruplar {
            let uyelar = g
                .indeksler
                .iter()
                .map(|&i| idler.get(i).copied().ok_or_else(|| gecersiz("grup üyesi bulunamadı")))
                .collect::<Sonuc<Vec<_>>>()?;
            let ders_id = g.indeksler.first().map(|&i| girdiler[i].ders_id).unwrap_or_default();
            grup_yaz(&tx, ders_id, &g.ortak_html, &uyelar)?;
        }
        tx.commit()?;
        Ok(idler)
    }
}

/// Grup kurallarını denetler ve grubu verilen işlem içinde yazar.
fn grup_yaz(tx: &Transaction<'_>, ders_id: i64, ortak_html: &str, soru_idler: &[i64]) -> Sonuc<i64> {
    {
        if soru_idler.len() < 2 {
            return Err(gecersiz("en az iki soru seçilmeli"));
        }
        if soru_idler.iter().collect::<HashSet<_>>().len() != soru_idler.len() {
            return Err(gecersiz("aynı soru iki kez seçilmiş"));
        }
        if bos_html(ortak_html) {
            return Err(gecersiz("ortak metin boş"));
        }
        for id in soru_idler {
            let satir: Option<(i64, Option<i64>)> = tx
                .query_row("SELECT ders_id, grup_id FROM soru WHERE id = ?1", [id], |r| Ok((r.get(0)?, r.get(1)?)))
                .ok();
            match satir {
                None => return Err(DepoHata::Bulunamadi),
                Some((d, _)) if d != ders_id => return Err(gecersiz("sorular aynı derse ait değil")),
                Some((_, Some(_))) => return Err(gecersiz("sorulardan biri zaten bir grupta")),
                _ => {}
            }
        }
        tx.execute("INSERT INTO soru_grubu (ders_id, ortak_html) VALUES (?1, ?2)", (ders_id, ortak_html))?;
        let grup = tx.last_insert_rowid();
        for (sira, id) in soru_idler.iter().enumerate() {
            tx.execute("UPDATE soru SET grup_id = ?2, grup_sira = ?3 WHERE id = ?1", (id, grup, sira as i64))?;
        }
        Ok(grup)
    }
}

impl Depo {
    /// Grubu dağıtır: sorular kalır, grup bilgisi ve ortak metin silinir.
    pub fn grup_coz(&self, grup_id: i64) -> Sonuc<()> {
        let tx = self.conn.unchecked_transaction()?;
        tx.execute("UPDATE soru SET grup_id = NULL, grup_sira = NULL WHERE grup_id = ?1", [grup_id])?;
        let silinen = tx.execute("DELETE FROM soru_grubu WHERE id = ?1", [grup_id])?;
        if silinen == 0 {
            return Err(DepoHata::Bulunamadi);
        }
        tx.commit()?;
        Ok(())
    }
}
