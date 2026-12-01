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
fn sinav_gruplu_sorulari_aynen_geri_okur() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "<p>Birinci soru</p>", 5)).unwrap();
    let s2 = d.soru_kaydet(&soru_girdi(ders.id, "<p>İkinci soru</p>", 5)).unwrap();
    let mut girdi = sinav_girdi(&d, ders.id, &[s1, s2]);
    for (soru, sira) in girdi.sorular.iter_mut().zip([0, 1]) {
        soru.grup_anahtari = Some("g17".into());
        soru.grup_sira = Some(sira);
        soru.grup_ortak_html = Some("<p>Sentetik ortak metin</p>".into());
    }

    let id = d.sinav_kaydet(&girdi).unwrap();
    let kayit = d.sinav_getir(id).unwrap();
    assert_eq!(kayit.girdi.sorular, girdi.sorular);
}

#[test]
fn eski_sinav_ders_adini_ve_kitapciklari_okur() {
    let d = depo();
    let ders = d.ders_ekle("Anatomi").unwrap();
    let s1 = d.soru_kaydet(&soru_girdi(ders.id, "<p>Birinci soru</p>", 5)).unwrap();
    let s2 = d.soru_kaydet(&soru_girdi(ders.id, "<p>İkinci soru</p>", 5)).unwrap();
    let mut girdi = sinav_girdi(&d, ders.id, &[s1, s2]);
    let mut b = girdi.kitapciklar[0].clone();
    b.harf = "B".into();
    b.ogeler.reverse();
    b.ogeler[0].sik_dizilimi.swap(0, 1);
    b.ogeler[0].dogru_harf = "B".into();
    girdi.kitapciklar.insert(0, b);
    let id = d.sinav_kaydet(&girdi).unwrap();
    // Ders adı kopyası olmayan eski kaydı canlandır.
    d.conn.execute("UPDATE sinav SET ders_ad = NULL WHERE id = ?1", [id]).unwrap();
    d.ders_yeniden_adlandir(ders.id, "Anatomi II").unwrap();

    // Okuma, kitapçıkları eklenme sırasıyla değil harf sırasıyla döndürür.
    girdi.kitapciklar.reverse();
    let kayit = d.sinav_getir(id).unwrap();
    assert_eq!(kayit.id, id);
    assert_eq!(kayit.ders_ad, "Anatomi II");
    assert_eq!(kayit.girdi, girdi);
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
