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

#[test]
fn soru_toplu_sil_tek_islemde_siler_ve_sinavi_etkilemez() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let idler = d
        .soru_toplu_kaydet(&[
            soru_girdi(ders.id, "<p>Soru 1</p>", 5),
            soru_girdi(ders.id, "<p>Soru 2</p>", 5),
            soru_girdi(ders.id, "<p>Soru 3</p>", 5),
        ])
        .unwrap();
    let (id1, id2, id3) = (idler[0], idler[1], idler[2]);
    d.grup_olustur(ders.id, "<p>Ortak metin</p>", &[id1, id2]).unwrap();
    let sinav_id = d.sinav_kaydet(&sinav_girdi(&d, ders.id, &[id1])).unwrap();

    assert_eq!(d.soru_toplu_sil(&[]).unwrap(), 0);
    assert_eq!(d.soru_toplu_sil(&[id1, id2]).unwrap(), 2);

    let kalan = d.soru_listele(ders.id, None).unwrap();
    assert_eq!(kalan.iter().map(|s| s.id).collect::<Vec<_>>(), vec![id3]);

    let sinav = d.sinav_getir(sinav_id).unwrap();
    assert_eq!(sinav.girdi.sorular.len(), 1);
    assert_eq!(sinav.girdi.sorular[0].kok_html, "<p>Soru 1</p>");
    assert_eq!(sinav.girdi.sorular[0].kaynak_soru_id, None);

    assert_eq!(d.soru_toplu_sil(&[id3]).unwrap(), 1);
    assert!(d.soru_listele(ders.id, None).unwrap().is_empty());
    let grup_sayisi: i64 = d.conn.query_row("SELECT COUNT(*) FROM soru_grubu", [], |r| r.get(0)).unwrap();
    assert_eq!(grup_sayisi, 0);
}
