mod baslatma;
pub mod depo;
pub mod emf;
pub mod komutlar;
pub mod pdf;
pub mod veri_klasoru;

pub use baslatma::baslatma_hatasi_metni;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let sonuc = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(baslatma::hazirla)
        .invoke_handler(tauri::generate_handler![
            komutlar::yedek_al,
            komutlar::yedek_ozeti,
            komutlar::geri_yukle,
            komutlar::yedek_durumu,
            komutlar::veri_klasoru_yolu,
            komutlar::ders_listele,
            komutlar::ders_ekle,
            komutlar::konu_listele,
            komutlar::konu_ekle,
            komutlar::ders_yeniden_adlandir,
            komutlar::konu_yeniden_adlandir,
            komutlar::soru_listele,
            komutlar::soru_kaydet,
            komutlar::soru_sil,
            komutlar::soru_toplu_sil,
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
            komutlar::html_pdf_baytlari,
            komutlar::dosya_yaz,
        ])
        .run(tauri::generate_context!());
    if let Err(e) = sonuc {
        // Ör. WebView2 çalışma ortamı yoksa: konsolsuz sürümde sessizce kapanmasın.
        baslatma::hata_ile_kapat(&e.to_string());
    }
}
