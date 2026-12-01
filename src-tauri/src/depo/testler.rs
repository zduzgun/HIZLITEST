//! Veri katmanı testleri. Bütün veriler sentetiktir.
use super::tipler::{EvrakSoru, GrupTanimi, Kitapcik, KitapcikOge, Secenek, SinavGirdi, SoruGirdi};
use super::yedek::yedek_ozeti;
use super::{Depo, DepoHata, HARFLER, varsayilan_kapak};

fn depo() -> Depo {
    Depo::bellekte().unwrap()
}

fn secenekler(n: usize, dogru: usize) -> Vec<Secenek> {
    (0..n).map(|i| Secenek { html: format!("<p>Şık {i}</p>"), dogru: i == dogru }).collect()
}

fn soru_girdi(ders_id: i64, kok: &str, n: usize) -> SoruGirdi {
    SoruGirdi {
        id: None,
        ders_id,
        konu_id: None,
        kok_html: kok.to_string(),
        secenekler: secenekler(n, 0),
        siklari_karistirma: true,
        grup_id: None,
        grup_sira: None,
    }
}

/// Havuz sorularından tek kitapçıklı (A, orijinal sıra) geçerli bir sınav girdisi kurar.
fn sinav_girdi(d: &Depo, ders_id: i64, soru_idler: &[i64]) -> SinavGirdi {
    let havuz = d.soru_listele(ders_id, None).unwrap();
    let sorular: Vec<EvrakSoru> = soru_idler
        .iter()
        .map(|id| {
            let s = havuz.iter().find(|s| s.id == *id).unwrap();
            EvrakSoru {
                kaynak_soru_id: Some(s.id),
                kok_html: s.kok_html.clone(),
                secenekler: s.secenekler.clone(),
                siklari_karistirma: s.siklari_karistirma,
                grup_anahtari: None,
                grup_sira: None,
                grup_ortak_html: None,
            }
        })
        .collect();
    let ogeler = sorular
        .iter()
        .enumerate()
        .map(|(i, s)| KitapcikOge {
            soru_sira: i,
            sik_dizilimi: (0..s.secenekler.len()).collect(),
            dogru_harf: HARFLER[s.secenekler.iter().position(|x| x.dogru).unwrap()].to_string(),
        })
        .collect();
    SinavGirdi {
        ders_id,
        ad: "Ara Sınav".into(),
        tarih: "2026-12-15".into(),
        sure_dakika: 60,
        kapak: varsayilan_kapak(),
        sik_sayisi: 5,
        sorular,
        kitapciklar: vec![Kitapcik { harf: "A".into(), ogeler }],
    }
}

// Konular dosyalara ayrılır, cargo test filtrelerinde aynı modül yolu korunur.
include!("testler/ders_konu.rs");
include!("testler/soru_grup.rs");
include!("testler/sinav.rs");
include!("testler/yedek.rs");
