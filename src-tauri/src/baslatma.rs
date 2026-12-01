use std::sync::Mutex;

use tauri::Manager;

use crate::{depo, komutlar, veri_klasoru};

#[cfg(debug_assertions)]
use crate::pdf;

/// Yalnız geliştirme derlemesi: HIZLITEST_DENEME_HTML ve HIZLITEST_DENEME_PDF tanımlıysa
/// HTML'i PDF'e basar, sonucu `<pdf>.sonuc.txt` dosyasına yazar ve programı kapatır.
#[cfg(debug_assertions)]
fn deneme_modu(app: &tauri::AppHandle) -> bool {
    let (Ok(html), Ok(pdf)) = (std::env::var("HIZLITEST_DENEME_HTML"), std::env::var("HIZLITEST_DENEME_PDF")) else {
        return false;
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let sonuc = match std::fs::read_to_string(&html) {
            Ok(icerik) => pdf::html_pdf_yaz_uygulama(app.clone(), icerik, pdf.clone()).await,
            Err(e) => Err(format!("HTML okunamadı: {e}")),
        };
        let _ = std::fs::write(format!("{pdf}.sonuc.txt"), format!("{sonuc:?}"));
        app.exit(0);
    });
    true
}

/// Program açılamadığında gösterilen metin. Sürüm derlemesinin konsolu olmadığı için
/// bu metin gösterilmezse öğretim üyesi hiçbir şey görmeden programın kapandığını sanır.
pub fn baslatma_hatasi_metni(ayrinti: &str) -> String {
    format!(
        "HIZLITEST açılamadı.\n\n{ayrinti}\n\nProgramı yazma korumalı bir yerden (ör. kilitli USB bellek) \
         çalıştırıyorsanız klasörü yazılabilir bir yere kopyalayıp oradan açın."
    )
}

/// Açılış hatasını Windows uyarı kutusuyla gösterir.
fn hata_kutusu(metin: &str) {
    #[cfg(windows)]
    {
        use windows::core::PCWSTR;
        use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
        let genis = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
        let (m, b) = (genis(metin), genis("HIZLITEST"));
        unsafe {
            MessageBoxW(None, PCWSTR(m.as_ptr()), PCWSTR(b.as_ptr()), MB_OK | MB_ICONERROR);
        }
    }
    #[cfg(not(windows))]
    eprintln!("{metin}");
}

/// Kurulum adımı: veri klasörünü ve veritabanını açar.
fn kur(app: &mut tauri::App) -> Result<(), String> {
    // Geliştirme derlemesinde HIZLITEST_VERI_KOK ile deneme verisi ayrı bir klasöre yönlendirilir.
    #[cfg(debug_assertions)]
    let klasor = match std::env::var_os("HIZLITEST_VERI_KOK") {
        Some(kok) => veri_klasoru::veri_klasoru_kok(std::path::Path::new(&kok)),
        None => veri_klasoru::veri_klasoru(),
    };
    #[cfg(not(debug_assertions))]
    let klasor = veri_klasoru::veri_klasoru();
    let klasor = klasor.map_err(|e| format!("Veri klasörü açılamadı: {e}"))?;
    let yol = klasor.join(veri_klasoru::VERITABANI);
    let depo = depo::Depo::ac(&yol).map_err(|e| format!("Veritabanı açılamadı ({}): {e}", yol.display()))?;
    app.manage(Mutex::new(depo));
    app.manage(komutlar::VeriKlasoru(klasor));
    Ok(())
}

pub(super) fn hazirla(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    if let Err(e) = kur(app) {
        // Pencere kurulumdan önce açılıyor; veritabanı olmadan komut hatası gösterir, arkada kalmasın.
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.hide();
        }
        hata_ile_kapat(&e);
    }
    #[cfg(debug_assertions)]
    if deneme_modu(app.handle()) {
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.hide();
        }
    }
    Ok(())
}

pub(super) fn hata_ile_kapat(ayrinti: &str) -> ! {
    hata_kutusu(&baslatma_hatasi_metni(ayrinti));
    std::process::exit(1);
}

#[cfg(test)]
mod tests {
    #[test]
    fn duman() {
        assert_eq!(2 + 2, 4);
    }

    #[test]
    fn baslatma_hatasi_turkce_ve_ayrintili() {
        let m = super::baslatma_hatasi_metni("E:\\HIZLITEST-veri klasörü oluşturulamadı: Erişim engellendi");
        assert!(m.starts_with("HIZLITEST açılamadı."), "{m}");
        assert!(m.contains("E:\\HIZLITEST-veri"), "{m}");
        assert!(m.contains("yazılabilir"), "yazma korumalı konum için yol göstermeli: {m}");
    }
}
