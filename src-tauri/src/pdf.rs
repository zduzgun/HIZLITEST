//! HTML'i WebView2'nin PrintToPdf özelliğiyle PDF'e yazdırır. HTML geçici bir dosyaya yazılır,
//! görünmez bir pencerede açılır, yükleme bitince PDF'e basılır; pencere ve geçici dosya silinir.
use std::path::PathBuf;

#[derive(Debug, Clone, PartialEq)]
pub struct YazdirmaAyarlari {
    pub sayfa_genislik_inc: f64,
    pub sayfa_yukseklik_inc: f64,
    pub kenar_inc: f64,
    pub ust_alt_bilgi: bool,
    pub arka_plan: bool,
}

/// A4, kenar boşluğu 0 (boşluklar CSS @page ile), üst/alt bilgi kapalı, arka plan açık.
pub fn yazdirma_ayarlari() -> YazdirmaAyarlari {
    todo!()
}

/// %TEMP%\HIZLITEST\yazdir-<rastgele>.html
pub fn gecici_html_yolu() -> PathBuf {
    todo!()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn yazdirma_ayarlari_a4_ve_ustbilgisiz() {
        let a = yazdirma_ayarlari();
        assert!((a.sayfa_genislik_inc - 8.27).abs() < 0.01);
        assert!((a.sayfa_yukseklik_inc - 11.69).abs() < 0.01);
        assert_eq!(a.kenar_inc, 0.0);
        assert!(!a.ust_alt_bilgi);
        assert!(a.arka_plan);
    }

    #[test]
    fn gecici_html_yolu_temp_altinda_ve_benzersiz() {
        let a = gecici_html_yolu();
        let b = gecici_html_yolu();
        assert_ne!(a, b);
        assert!(a.starts_with(std::env::temp_dir().join("HIZLITEST")));
        assert_eq!(a.extension().unwrap(), "html");
        assert!(a.parent().unwrap().is_dir());
    }
}
