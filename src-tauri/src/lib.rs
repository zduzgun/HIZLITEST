pub mod depo;
pub mod emf;
pub mod komutlar;
pub mod pdf;
pub mod veri_klasoru;

use std::sync::Mutex;

use tauri::Manager;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Geliştirme derlemesinde HIZLITEST_VERI_KOK ile deneme verisi ayrı bir klasöre yönlendirilir.
            #[cfg(debug_assertions)]
            let klasor = match std::env::var_os("HIZLITEST_VERI_KOK") {
                Some(kok) => veri_klasoru::veri_klasoru_kok(std::path::Path::new(&kok))?,
                None => veri_klasoru::veri_klasoru()?,
            };
            #[cfg(not(debug_assertions))]
            let klasor = veri_klasoru::veri_klasoru()?;
            let yol = klasor.join(veri_klasoru::VERITABANI);
            let depo = depo::Depo::ac(&yol).map_err(|e| format!("Veritabanı açılamadı ({}): {e}", yol.display()))?;
            app.manage(Mutex::new(depo));
            app.manage(komutlar::VeriKlasoru(klasor));
            #[cfg(debug_assertions)]
            if deneme_modu(app.handle()) {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            komutlar::yedek_al,
            komutlar::yedek_ozeti,
            komutlar::geri_yukle,
            komutlar::yedek_durumu,
            komutlar::ders_listele,
            komutlar::ders_ekle,
            komutlar::konu_listele,
            komutlar::konu_ekle,
            komutlar::ders_yeniden_adlandir,
            komutlar::konu_yeniden_adlandir,
            komutlar::soru_listele,
            komutlar::soru_kaydet,
            komutlar::soru_sil,
            komutlar::soru_toplu_kaydet,
            komutlar::grup_olustur,
            komutlar::grup_coz,
            komutlar::resim_png_yap,
            komutlar::sinav_kaydet,
            komutlar::sinav_listele,
            komutlar::sinav_getir,
            komutlar::ayar_getir,
            komutlar::ayar_kaydet,
            komutlar::html_pdf_yaz,
        ])
        .run(tauri::generate_context!())
        .expect("HIZLITEST başlatılamadı");
}

#[cfg(test)]
mod tests {
    #[test]
    fn duman() {
        assert_eq!(2 + 2, 4);
    }
}
