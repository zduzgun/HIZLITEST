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
