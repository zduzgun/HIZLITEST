//! Veri katmanı testleri. Bütün veriler sentetiktir.
use super::tipler::*;
use super::yedek::yedek_ozeti;
use super::*;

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

#[test]
fn ders_ve_konu_eklenir_listelenir() {
    let d = depo();
    let anatomi = d.ders_ekle("  Anatomi ").unwrap();
    assert_eq!(anatomi.ad, "Anatomi");
    d.ders_ekle("Biyokimya").unwrap();
    assert_eq!(d.ders_listele().unwrap().iter().map(|x| x.ad.as_str()).collect::<Vec<_>>(), ["Anatomi", "Biyokimya"]);
    let konu = d.konu_ekle(anatomi.id, "Kemikler").unwrap();
    assert_eq!(d.konu_listele(anatomi.id).unwrap(), vec![konu]);
    assert!(matches!(d.ders_ekle("   "), Err(DepoHata::BosAd)));
}

#[test]
fn soru_kaydedilir_okunur_guncellenir() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let id = d.soru_kaydet(&soru_girdi(ders.id, "<p><strong>DEĞİLDİR</strong> α</p>", 5)).unwrap();
    let s = &d.soru_listele(ders.id, None).unwrap()[0];
    assert_eq!(s.id, id);
    assert_eq!(s.kok_html, "<p><strong>DEĞİLDİR</strong> α</p>");
    assert_eq!(s.secenekler, secenekler(5, 0));
    assert_eq!(s.son_kullanim_sirasi, None);

    let mut g = soru_girdi(ders.id, "<p>Düzeltilmiş</p>", 4);
    g.id = Some(id);
    g.secenekler = secenekler(4, 3);
    assert_eq!(d.soru_kaydet(&g).unwrap(), id);
    let s = &d.soru_listele(ders.id, None).unwrap()[0];
    assert_eq!(s.kok_html, "<p>Düzeltilmiş</p>");
    assert_eq!(s.secenekler, secenekler(4, 3));
}

#[test]
fn olmayan_soruyu_guncellemek_hata() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let mut g = soru_girdi(ders.id, "x", 5);
    g.id = Some(999);
    assert!(matches!(d.soru_kaydet(&g), Err(DepoHata::Bulunamadi)));
}

#[test]
fn soru_tek_dogru_sik_ister() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let mut g = soru_girdi(ders.id, "x", 5);
    g.secenekler.iter_mut().for_each(|s| s.dogru = false);
    assert!(matches!(d.soru_kaydet(&g), Err(DepoHata::DogruSikSayisi)));
    g.secenekler[0].dogru = true;
    g.secenekler[1].dogru = true;
    assert!(matches!(d.soru_kaydet(&g), Err(DepoHata::DogruSikSayisi)));
}

#[test]
fn sik_sayisi_4_ya_da_5() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    assert!(matches!(d.soru_kaydet(&soru_girdi(ders.id, "x", 3)), Err(DepoHata::SikSayisi)));
    assert!(matches!(d.soru_kaydet(&soru_girdi(ders.id, "x", 6)), Err(DepoHata::SikSayisi)));
}

#[test]
fn soru_listele_sik_sayisina_gore_suzer() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let dortlu = d.soru_kaydet(&soru_girdi(ders.id, "a", 4)).unwrap();
    d.soru_kaydet(&soru_girdi(ders.id, "b", 5)).unwrap();
    let liste = d.soru_listele(ders.id, Some(4)).unwrap();
    assert_eq!(liste.iter().map(|s| s.id).collect::<Vec<_>>(), vec![dortlu]);
    assert_eq!(d.soru_listele(ders.id, None).unwrap().len(), 2);
}

#[test]
fn soru_sil() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let id = d.soru_kaydet(&soru_girdi(ders.id, "a", 5)).unwrap();
    d.soru_sil(id).unwrap();
    assert!(d.soru_listele(ders.id, None).unwrap().is_empty());
}

#[test]
fn sinav_kaydedilir_ve_aynen_geri_okunur() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "<p>1</p>", 5)).unwrap();
    let s2 = d.soru_kaydet(&soru_girdi(ders.id, "<p>2</p>", 5)).unwrap();
    let girdi = sinav_girdi(&d, ders.id, &[s1, s2]);
    let id = d.sinav_kaydet(&girdi).unwrap();
    let kayit = d.sinav_getir(id).unwrap();
    assert_eq!(kayit.girdi, girdi);
    assert_eq!(kayit.ders_ad, "Anatomi");
    let ozet = d.sinav_listele().unwrap();
    assert_eq!(ozet.len(), 1);
    assert_eq!((ozet[0].kitapcik_sayisi, ozet[0].soru_sayisi), (1, 2));
}

#[test]
fn sinav_icerigi_soru_degisince_bozulmaz() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "<p>Eski kök</p>", 5)).unwrap();
    let id = d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[s1])).unwrap();
    let mut g = soru_girdi(ders.id, "<p>Yeni kök</p>", 5);
    g.id = Some(s1);
    d.soru_kaydet(&g).unwrap();
    assert_eq!(d.sinav_getir(id).unwrap().girdi.sorular[0].kok_html, "<p>Eski kök</p>");
}

#[test]
fn sinav_kaynak_soru_silinince_yuklenir() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "<p>Silinecek</p>", 5)).unwrap();
    let id = d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[s1])).unwrap();
    d.soru_sil(s1).unwrap();
    let kayit = d.sinav_getir(id).unwrap();
    assert_eq!(kayit.girdi.sorular[0].kaynak_soru_id, None);
    assert_eq!(kayit.girdi.sorular[0].kok_html, "<p>Silinecek</p>");
}

#[test]
fn sinav_kaydi_tutarsiz_kitapcigi_reddeder() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "a", 5)).unwrap();
    let s2 = d.soru_kaydet(&soru_girdi(ders.id, "b", 5)).unwrap();
    let iyi = sinav_girdi(&d, ders.id, &[s1, s2]);

    let mut permutasyon_degil = iyi.clone();
    permutasyon_degil.kitapciklar[0].ogeler[1].soru_sira = 0;
    let mut dizilim_bozuk = iyi.clone();
    dizilim_bozuk.kitapciklar[0].ogeler[0].sik_dizilimi = vec![0, 0, 1, 2, 3];
    let mut yanlis_harf = iyi.clone();
    yanlis_harf.kitapciklar[0].ogeler[0].dogru_harf = "C".into();
    let mut sik_sayisi_farkli = iyi.clone();
    sik_sayisi_farkli.sik_sayisi = 4;
    let mut gecersiz_harf = iyi.clone();
    gecersiz_harf.kitapciklar[0].harf = "F".into();
    let mut tekrar_harf = iyi.clone();
    tekrar_harf.kitapciklar.push(tekrar_harf.kitapciklar[0].clone());
    let mut bos = iyi.clone();
    bos.sorular.clear();
    bos.kitapciklar[0].ogeler.clear();

    for kotu in [permutasyon_degil, dizilim_bozuk, yanlis_harf, sik_sayisi_farkli, gecersiz_harf, tekrar_harf, bos] {
        assert!(matches!(d.sinav_kaydet(&kotu), Err(DepoHata::GecersizKitapcik(_))), "{kotu:?}");
    }
    assert!(d.sinav_listele().unwrap().is_empty(), "hatalı kayıt hiçbir satır bırakmamalı");
    assert!(d.sinav_kaydet(&iyi).is_ok());
}

#[test]
fn son_kullanim_sirasi() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "a", 5)).unwrap();
    let s2 = d.soru_kaydet(&soru_girdi(ders.id, "b", 5)).unwrap();
    let s3 = d.soru_kaydet(&soru_girdi(ders.id, "c", 5)).unwrap();
    d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[s1])).unwrap();
    d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[s2])).unwrap();
    let liste = d.soru_listele(ders.id, None).unwrap();
    let sira = |id: i64| liste.iter().find(|s| s.id == id).unwrap().son_kullanim_sirasi;
    assert_eq!((sira(s1), sira(s2), sira(s3)), (Some(2), Some(1), None));
}

#[test]
fn ayar_varsayilan_ve_kalici() {
    let d = depo();
    let k = d.ayar_getir().unwrap();
    assert_eq!(k.ust_satirlar, ["T.C.", "GİRESUN ÜNİVERSİTESİ", "DİŞ HEKİMLİĞİ FAKÜLTESİ"]);
    assert!(k.yonergeler.iter().any(|y| y.contains("{N}")));
    let mut yeni = k.clone();
    yeni.ust_satirlar = vec!["T.C.".into(), "ÖRNEK ÜNİVERSİTESİ".into()];
    d.ayar_kaydet(&yeni).unwrap();
    assert_eq!(d.ayar_getir().unwrap(), yeni);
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
fn ayni_ad_turkce_hata_verir() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let hata = d.ders_ekle("Anatomi").unwrap_err();
    assert!(matches!(hata, DepoHata::AyniAd), "{hata:?}");
    assert_eq!(hata.to_string(), "Bu adla bir kayıt zaten var.");
    d.konu_ekle(ders.id, "Kemikler").unwrap();
    assert!(matches!(d.konu_ekle(ders.id, "Kemikler"), Err(DepoHata::AyniAd)));
}

#[test]
fn ders_ve_konu_yeniden_adlandirilir() {
    let d = depo();
    let ders = d.ders_ekle("tıbbi biyoloji").unwrap();
    d.ders_ekle("Anatomi").unwrap();
    d.ders_yeniden_adlandir(ders.id, " Tıbbi Biyoloji ").unwrap();
    assert!(d.ders_listele().unwrap().iter().any(|x| x.id == ders.id && x.ad == "Tıbbi Biyoloji"));
    assert!(matches!(d.ders_yeniden_adlandir(ders.id, " "), Err(DepoHata::BosAd)));
    assert!(matches!(d.ders_yeniden_adlandir(ders.id, "Anatomi"), Err(DepoHata::AyniAd)));
    assert!(matches!(d.ders_yeniden_adlandir(999, "X"), Err(DepoHata::Bulunamadi)));
    let konu = d.konu_ekle(ders.id, "hücre").unwrap();
    d.konu_yeniden_adlandir(konu.id, "Hücre").unwrap();
    assert_eq!(d.konu_listele(ders.id).unwrap()[0].ad, "Hücre");
}

#[test]
fn sinav_ders_adini_kayit_aninda_saklar() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "a", 5)).unwrap();
    let id = d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[s1])).unwrap();
    d.ders_yeniden_adlandir(ders.id, "Anatomi II").unwrap();
    assert_eq!(d.sinav_getir(id).unwrap().ders_ad, "Anatomi");
    assert_eq!(d.sinav_listele().unwrap()[0].ders_ad, "Anatomi");
}

#[test]
fn toplu_kayit_hepsi_ya_da_hicbiri() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let mut kotu = soru_girdi(ders.id, "b", 5);
    kotu.secenekler[1].dogru = true;
    let girdiler = vec![soru_girdi(ders.id, "a", 5), kotu, soru_girdi(ders.id, "c", 4)];
    assert!(d.soru_toplu_kaydet(&girdiler).is_err());
    assert!(d.soru_listele(ders.id, None).unwrap().is_empty(), "hatalı toplu kayıt hiçbir soru bırakmamalı");
    let idler = d.soru_toplu_kaydet(&[soru_girdi(ders.id, "a", 5), soru_girdi(ders.id, "c", 4)]).unwrap();
    assert_eq!(idler.len(), 2);
    assert_eq!(d.soru_listele(ders.id, None).unwrap().len(), 2);
}

#[test]
fn grup_olustur_sirayi_ve_ortak_metni_yazar() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let idler = d.soru_toplu_kaydet(&[soru_girdi(ders.id, "a", 5), soru_girdi(ders.id, "b", 5), soru_girdi(ders.id, "c", 5)]).unwrap();
    let sira = vec![idler[2], idler[0], idler[1]];
    let grup = d.grup_olustur(ders.id, "<p>Vaka metni</p>", &sira).unwrap();
    let liste = d.soru_listele(ders.id, None).unwrap();
    for (beklenen, id) in sira.iter().enumerate() {
        let s = liste.iter().find(|s| s.id == *id).unwrap();
        assert_eq!(s.grup_id, Some(grup));
        assert_eq!(s.grup_sira, Some(beklenen as i64));
        assert_eq!(s.grup_ortak_html.as_deref(), Some("<p>Vaka metni</p>"));
    }
}

#[test]
fn grup_kurallari() {
    let d = depo();
    let a = d.ders_ekle("Anatomi").unwrap();
    let b = d.ders_ekle("Fizyoloji").unwrap();
    let sa = d.soru_toplu_kaydet(&[soru_girdi(a.id, "a", 5), soru_girdi(a.id, "b", 5)]).unwrap();
    let sb = d.soru_kaydet(&soru_girdi(b.id, "x", 5)).unwrap();
    assert!(matches!(d.grup_olustur(a.id, "<p>m</p>", &[sa[0]]), Err(DepoHata::GecersizGrup(_))), "tek soru");
    assert!(matches!(d.grup_olustur(a.id, "<p>m</p>", &[sa[0], sb]), Err(DepoHata::GecersizGrup(_))), "başka ders");
    assert!(matches!(d.grup_olustur(a.id, "<p>m</p>", &[sa[0], sa[0]]), Err(DepoHata::GecersizGrup(_))), "tekrar");
    assert!(matches!(d.grup_olustur(a.id, "  ", &sa), Err(DepoHata::GecersizGrup(_))), "boş ortak metin");
    let g1 = d.grup_olustur(a.id, "<p>m</p>", &sa).unwrap();
    let sc = d.soru_kaydet(&soru_girdi(a.id, "c", 5)).unwrap();
    assert!(matches!(d.grup_olustur(a.id, "<p>m</p>", &[sa[0], sc]), Err(DepoHata::GecersizGrup(_))), "zaten grupta");
    let _ = g1;
}

#[test]
fn grup_coz_sorulari_serbest_birakir() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let idler = d.soru_toplu_kaydet(&[soru_girdi(ders.id, "a", 5), soru_girdi(ders.id, "b", 5)]).unwrap();
    let grup = d.grup_olustur(ders.id, "<p>m</p>", &idler).unwrap();
    d.grup_coz(grup).unwrap();
    for s in d.soru_listele(ders.id, None).unwrap() {
        assert_eq!((s.grup_id, s.grup_sira, s.grup_ortak_html), (None, None, None));
    }
    assert!(matches!(d.grup_coz(grup), Err(DepoHata::Bulunamadi)));
}

#[test]
fn toplu_kayit_gruplarla_tek_islem() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let girdiler = vec![soru_girdi(ders.id, "a", 4), soru_girdi(ders.id, "b", 4), soru_girdi(ders.id, "c", 4)];
    // Geçersiz grup (boş ortak metin) -> sorular da yazılmaz.
    let kotu = vec![GrupTanimi { ortak_html: "  ".into(), indeksler: vec![0, 1] }];
    assert!(matches!(d.soru_toplu_kaydet_gruplu(&girdiler, &kotu), Err(DepoHata::GecersizGrup(_))));
    assert!(d.soru_listele(ders.id, None).unwrap().is_empty(), "grup kurulamazsa hiçbir soru kalmamalı");
    // Dizin dışı indeks de reddedilir.
    let tasan = vec![GrupTanimi { ortak_html: "<p>Vaka</p>".into(), indeksler: vec![0, 7] }];
    assert!(matches!(d.soru_toplu_kaydet_gruplu(&girdiler, &tasan), Err(DepoHata::GecersizGrup(_))));
    assert!(d.soru_listele(ders.id, None).unwrap().is_empty());
    // Geçerli: 3 soru, ilk ikisi grupta.
    let iyi = vec![GrupTanimi { ortak_html: "<p>Vaka</p>".into(), indeksler: vec![1, 0] }];
    let idler = d.soru_toplu_kaydet_gruplu(&girdiler, &iyi).unwrap();
    let liste = d.soru_listele(ders.id, None).unwrap();
    let bul = |id: i64| liste.iter().find(|s| s.id == id).unwrap();
    assert_eq!((bul(idler[1]).grup_sira, bul(idler[0]).grup_sira), (Some(0), Some(1)));
    assert_eq!(bul(idler[0]).grup_ortak_html.as_deref(), Some("<p>Vaka</p>"));
    assert_eq!(bul(idler[2]).grup_id, None);
}

// ---- Yedekleme (Plan 2b) ----

fn dosyadaki_depo(klasor: &std::path::Path, ad: &str) -> Depo {
    Depo::ac(&klasor.join(ad)).unwrap()
}

fn sayilar(d: &Depo) -> (usize, usize) {
    let ders = d.ders_listele().unwrap();
    let soru: usize = ders.iter().map(|x| d.soru_listele(x.id, None).unwrap().len()).sum();
    (ders.len(), soru)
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
