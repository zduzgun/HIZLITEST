fn dosyadaki_depo(klasor: &std::path::Path, ad: &str) -> Depo {
    Depo::ac(&klasor.join(ad)).unwrap()
}

fn sayilar(d: &Depo) -> (usize, usize) {
    let ders = d.ders_listele().unwrap();
    let soru: usize = ders.iter().map(|x| d.soru_listele(x.id, None).unwrap().len()).sum();
    (ders.len(), soru)
}

#[test]
fn dosyadaki_depo_yeniden_acilir() {
    let klasor = tempfile::tempdir().unwrap();
    let yol = klasor.path().join("hizlitest.db");
    {
        let d = Depo::ac(&yol).unwrap();
        d.ders_ekle("Fizyoloji").unwrap();
    }
    let d = Depo::ac(&yol).unwrap();
    assert_eq!(d.ders_listele().unwrap()[0].ad, "Fizyoloji");
}

#[test]
fn yedek_ve_geri_yukleme_gidis_donus() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    let ders = d.ders_ekle("Anatomi").unwrap();
    d.soru_kaydet(&soru_girdi(ders.id, "<p>Yedekteki soru</p>", 5)).unwrap();
    let yedek = k.path().join("yedek.hizlitest");
    d.yedek_al(&yedek).unwrap();
    d.ders_ekle("Sonradan eklenen").unwrap();
    let ozet = yedek_ozeti(&yedek).unwrap();
    assert_eq!((ozet.ders_sayisi, ozet.soru_sayisi, ozet.sinav_sayisi), (1, 1, 0));
    d.geri_yukle(&yedek, &k.path().join("guvenlik")).unwrap();
    assert_eq!(sayilar(&d), (1, 1));
    assert_eq!(d.ders_listele().unwrap()[0].ad, "Anatomi");
}

#[test]
fn yedek_acik_baglantidan_tutarli() {
    let k = tempfile::tempdir().unwrap();
    let d = dosyadaki_depo(k.path(), "ana.db");
    let ders = d.ders_ekle("Fizyoloji").unwrap();
    for i in 0..30 {
        d.soru_kaydet(&soru_girdi(ders.id, &format!("<p>{i}</p>"), 5)).unwrap();
    }
    let yedek = k.path().join("y.hizlitest");
    d.yedek_al(&yedek).unwrap();
    let kopya = Depo::ac(&yedek).unwrap();
    assert_eq!(sayilar(&kopya), (1, 30));
}

#[test]
fn geri_yukleme_once_guvenlik_yedegi_alir() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    d.ders_ekle("Eski").unwrap();
    let yedek = k.path().join("y.hizlitest");
    dosyadaki_depo(k.path(), "baska.db").yedek_al(&yedek).unwrap();
    let guvenlik = d.geri_yukle(&yedek, &k.path().join("guvenlik")).unwrap();
    assert!(guvenlik.starts_with(k.path().join("guvenlik")) && guvenlik.exists());
    assert_eq!(Depo::ac(&guvenlik).unwrap().ders_listele().unwrap()[0].ad, "Eski");
    assert!(d.ders_listele().unwrap().is_empty());
}

#[test]
fn bozuk_yedek_mevcut_veriyi_bozmaz() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    d.ders_ekle("Korunan").unwrap();
    let metin = k.path().join("metin.hizlitest");
    std::fs::write(&metin, "bu bir yedek değil").unwrap();
    let baska = k.path().join("baska.hizlitest");
    rusqlite::Connection::open(&baska).unwrap().execute_batch("CREATE TABLE x(a); PRAGMA user_version = 1;").unwrap();
    let bos = k.path().join("bos.hizlitest");
    std::fs::write(&bos, "").unwrap();
    for kotu in [&metin, &baska, &bos, &k.path().join("yok.hizlitest")] {
        assert!(matches!(d.geri_yukle(kotu, &k.path().join("g")), Err(DepoHata::GecersizYedek(_))), "{kotu:?}");
        assert_eq!(d.ders_listele().unwrap()[0].ad, "Korunan");
    }
}

#[test]
fn yeni_sema_yedegi_reddedilir() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    let yedek = k.path().join("y.hizlitest");
    d.yedek_al(&yedek).unwrap();
    rusqlite::Connection::open(&yedek).unwrap().pragma_update(None, "user_version", 99).unwrap();
    assert!(matches!(d.geri_yukle(&yedek, &k.path().join("g")), Err(DepoHata::GecersizYedek(_))));
}

#[test]
fn eski_sema_yedegi_gocle_acilir() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s = d.soru_kaydet(&soru_girdi(ders.id, "a", 5)).unwrap();
    d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[s])).unwrap();
    let yedek = k.path().join("eski.hizlitest");
    d.yedek_al(&yedek).unwrap();
    // 1. sürüme geri götür: 2. göçün eklediği sütun yok.
    let c = rusqlite::Connection::open(&yedek).unwrap();
    c.execute_batch("ALTER TABLE sinav DROP COLUMN ders_ad; PRAGMA user_version = 1;").unwrap();
    drop(c);
    d.geri_yukle(&yedek, &k.path().join("g")).unwrap();
    assert_eq!(d.sinav_listele().unwrap()[0].ders_ad, "Anatomi");
}

#[test]
fn basarisiz_goc_mevcut_veriyi_geri_getirir() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    d.ders_ekle("Korunan").unwrap();
    let yedek = k.path().join("goc-olmaz.hizlitest");
    dosyadaki_depo(k.path(), "baska.db").yedek_al(&yedek).unwrap();
    // 1. sürüm görünüyor ama 2. göçün ekleyeceği sütun zaten var: göç "duplicate column" ile düşer.
    rusqlite::Connection::open(&yedek).unwrap().pragma_update(None, "user_version", 1).unwrap();
    assert!(matches!(d.geri_yukle(&yedek, &k.path().join("g")), Err(DepoHata::GecersizYedek(_))));
    assert_eq!(d.ders_listele().unwrap()[0].ad, "Korunan");
    let surum: i64 = d.conn.pragma_query_value(None, "user_version", |r| r.get(0)).unwrap();
    assert_eq!(surum, super::sema::SURUM);
}

#[test]
fn hasarli_ama_acilabilen_yedek_reddedilir() {
    let k = tempfile::tempdir().unwrap();
    let mut d = dosyadaki_depo(k.path(), "ana.db");
    d.ders_ekle("Korunan").unwrap();
    let yedek = k.path().join("hasarli.hizlitest");
    d.yedek_al(&yedek).unwrap();
    // Sayılan tablolara dokunmadan bir dizin sayfasını boz (bozuk USB kopyası gibi).
    let (sayfa, kok): (i64, i64) = {
        let c = rusqlite::Connection::open(&yedek).unwrap();
        let sayfa = c.pragma_query_value(None, "page_size", |r| r.get(0)).unwrap();
        let kok = c
            .query_row("SELECT rootpage FROM sqlite_master WHERE name = 'sinav_soru_kaynak'", [], |r| r.get(0))
            .unwrap();
        (sayfa, kok)
    };
    let mut bayt = std::fs::read(&yedek).unwrap();
    let bas = ((kok - 1) * sayfa) as usize;
    bayt[bas..bas + sayfa as usize].fill(0xFF);
    std::fs::write(&yedek, bayt).unwrap();
    assert!(matches!(yedek_ozeti(&yedek), Err(DepoHata::GecersizYedek(_))));
    assert!(matches!(d.geri_yukle(&yedek, &k.path().join("g")), Err(DepoHata::GecersizYedek(_))));
    assert_eq!(d.ders_listele().unwrap()[0].ad, "Korunan");
}

#[test]
fn yazma_yarida_kalirsa_onceki_dosya_korunur() {
    let k = tempfile::tempdir().unwrap();
    let hedef = k.path().join("y.hizlitest");
    std::fs::write(&hedef, "önceki iyi yedek").unwrap();
    let sonuc = super::yedek::yerine_koy(&hedef, |gecici| {
        std::fs::write(gecici, "yarım").unwrap();
        Err(DepoHata::GecersizYedek("disk doldu".into()))
    });
    assert!(sonuc.is_err());
    assert_eq!(std::fs::read_to_string(&hedef).unwrap(), "önceki iyi yedek");
    assert_eq!(std::fs::read_dir(k.path()).unwrap().count(), 1, "geçici dosya kalmamalı");
}

#[test]
fn yedek_var_olan_dosyanin_uzerine_yazilir() {
    let k = tempfile::tempdir().unwrap();
    let d = dosyadaki_depo(k.path(), "ana.db");
    let yedek = k.path().join("y.hizlitest");
    std::fs::write(&yedek, "eski").unwrap();
    d.ders_ekle("Yeni").unwrap();
    d.yedek_al(&yedek).unwrap();
    assert_eq!(yedek_ozeti(&yedek).unwrap().ders_sayisi, 1);
    let adlar: Vec<_> = std::fs::read_dir(k.path()).unwrap().map(|e| e.unwrap().file_name()).collect();
    assert_eq!(adlar.len(), 2, "yalnız ana.db ve yedek: {adlar:?}");
}

#[test]
fn son_yedek_zamani_kaydedilir() {
    let k = tempfile::tempdir().unwrap();
    let d = dosyadaki_depo(k.path(), "ana.db");
    assert_eq!(d.son_yedek().unwrap(), None);
    d.yedek_al(&k.path().join("y.hizlitest")).unwrap();
    assert!(d.son_yedek().unwrap().is_some_and(|z| z.len() >= 19));
}

#[test]
fn yedek_durumu_hatirlatma_icin() {
    let k = tempfile::tempdir().unwrap();
    let d = dosyadaki_depo(k.path(), "ana.db");
    let bos = d.yedek_durumu().unwrap();
    assert_eq!((bos.son_yedek, bos.soru_sayisi, bos.en_eski_soru), (None, 0, None));
    let ders = d.ders_ekle("Anatomi").unwrap();
    d.soru_kaydet(&soru_girdi(ders.id, "a", 5)).unwrap();
    d.soru_kaydet(&soru_girdi(ders.id, "b", 5)).unwrap();
    d.yedek_al(&k.path().join("y.hizlitest")).unwrap();
    let dolu = d.yedek_durumu().unwrap();
    assert_eq!(dolu.soru_sayisi, 2);
    assert!(dolu.son_yedek.is_some() && dolu.en_eski_soru.is_some());
}
