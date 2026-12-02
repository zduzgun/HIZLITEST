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
    YazdirmaAyarlari {
        sayfa_genislik_inc: 210.0 / 25.4,
        sayfa_yukseklik_inc: 297.0 / 25.4,
        kenar_inc: 0.0,
        ust_alt_bilgi: false,
        arka_plan: true,
    }
}

/// %TEMP%\HIZLITEST\yazdir-<rastgele>.<uzanti>
fn gecici_dosya_yolu(uzanti: &str) -> PathBuf {
    use std::sync::atomic::{AtomicU64, Ordering};
    static SAYAC: AtomicU64 = AtomicU64::new(0);
    let klasor = std::env::temp_dir().join("HIZLITEST");
    let _ = std::fs::create_dir_all(&klasor);
    let zaman = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let sira = SAYAC.fetch_add(1, Ordering::Relaxed);
    klasor.join(format!("yazdir-{}-{zaman}-{sira}.{uzanti}", std::process::id()))
}

/// %TEMP%\HIZLITEST\yazdir-<rastgele>.html
pub fn gecici_html_yolu() -> PathBuf {
    gecici_dosya_yolu("html")
}

/// %TEMP%\HIZLITEST\yazdir-<rastgele>.pdf
pub fn gecici_pdf_yolu() -> PathBuf {
    gecici_dosya_yolu("pdf")
}

use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use tauri::webview::{PageLoadEvent, PlatformWebview};
use tauri::{AppHandle, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_7, ICoreWebView2Environment6, COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT,
};
use webview2_com::PrintToPdfCompletedHandler;
use windows_core::{Interface, HSTRING};

type Sonuc = Result<(), String>;

const ZAMAN_ASIMI: Duration = Duration::from_secs(60);
/// Sayfa yüklendikten sonra gömülü yazı tiplerinin ve resimlerin oturması için kısa bekleme.
const YERLESME: Duration = Duration::from_millis(500);

/// WebView2'ye PDF yazdırma işini başlatır; sonuç `gonder` ile döner.
unsafe fn yazdirmayi_baslat(pw: &PlatformWebview, hedef: &str, gonder: mpsc::Sender<Sonuc>) -> windows_core::Result<()> {
    unsafe {
        let a = yazdirma_ayarlari();
        let cekirdek = pw.controller().CoreWebView2()?.cast::<ICoreWebView2_7>()?;
        let ayar = pw.environment().cast::<ICoreWebView2Environment6>()?.CreatePrintSettings()?;
        ayar.SetOrientation(COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT)?;
        ayar.SetPageWidth(a.sayfa_genislik_inc)?;
        ayar.SetPageHeight(a.sayfa_yukseklik_inc)?;
        ayar.SetMarginTop(a.kenar_inc)?;
        ayar.SetMarginBottom(a.kenar_inc)?;
        ayar.SetMarginLeft(a.kenar_inc)?;
        ayar.SetMarginRight(a.kenar_inc)?;
        ayar.SetScaleFactor(1.0)?;
        ayar.SetShouldPrintHeaderAndFooter(a.ust_alt_bilgi)?;
        ayar.SetShouldPrintBackgrounds(a.arka_plan)?;
        let bitince = PrintToPdfCompletedHandler::create(Box::new(move |hr, basarili| {
            let _ = gonder.send(match (hr, basarili) {
                (Ok(()), true) => Ok(()),
                (Err(e), _) => Err(format!("PDF yazılamadı: {e}")),
                _ => Err("PDF yazılamadı. Dosya başka bir programda açık olabilir.".into()),
            });
            Ok(())
        }));
        cekirdek.PrintToPdf(&HSTRING::from(hedef), &ayar, &bitince)
    }
}

/// HTML'i A4 PDF olarak `hedef` yoluna yazar.
pub async fn html_pdf_yaz_uygulama<R: Runtime>(app: AppHandle<R>, html: String, hedef: String) -> Sonuc {
    let gecici = gecici_html_yolu();
    std::fs::write(&gecici, html.as_bytes()).map_err(|e| format!("Geçici dosya yazılamadı: {e}"))?;
    let adres = url::Url::from_file_path(&gecici).map_err(|_| "Geçici dosya yolu geçersiz.".to_string())?;
    let etiket = gecici.file_stem().and_then(|s| s.to_str()).unwrap_or("yazdir").replace('.', "-");

    let (gonder, al) = mpsc::channel::<Sonuc>();
    let gonderici = Arc::new(Mutex::new(Some(gonder)));
    let hedef_kopya = hedef.clone();
    let pencere = WebviewWindowBuilder::new(&app, &etiket, WebviewUrl::External(adres))
        .visible(false)
        .inner_size(794.0, 1123.0)
        .on_page_load(move |w, yuk| {
            if yuk.event() != PageLoadEvent::Finished {
                return;
            }
            let Some(gonder) = gonderici.lock().ok().and_then(|mut g| g.take()) else { return };
            let hedef = hedef_kopya.clone();
            std::thread::spawn(move || {
                std::thread::sleep(YERLESME);
                let hata_icin = gonder.clone();
                let sonuc = w.with_webview(move |pw| {
                    if let Err(e) = unsafe { yazdirmayi_baslat(&pw, &hedef, gonder.clone()) } {
                        let _ = gonder.send(Err(format!("PDF yazdırma başlatılamadı: {e}")));
                    }
                });
                if let Err(e) = sonuc {
                    let _ = hata_icin.send(Err(format!("Yazdırma penceresine ulaşılamadı: {e}")));
                }
            });
        })
        .build()
        .map_err(|e| format!("Yazdırma penceresi açılamadı: {e}"))?;

    let sonuc = tauri::async_runtime::spawn_blocking(move || {
        al.recv_timeout(ZAMAN_ASIMI).unwrap_or_else(|_| Err("PDF yazdırma zaman aşımına uğradı.".into()))
    })
    .await
    .unwrap_or_else(|e| Err(format!("PDF yazdırma kesildi: {e}")));

    let _ = pencere.destroy();
    let _ = std::fs::remove_file(&gecici);
    if let Some(w) = app.get_webview_window(&etiket) {
        let _ = w.destroy();
    }
    sonuc
}

/// HTML'i A4 PDF baytları olarak üretir; geçici PDF dosyasını temizler.
pub async fn html_pdf_baytlari_uygulama<R: Runtime>(app: AppHandle<R>, html: String) -> Result<Vec<u8>, String> {
    let gecici = gecici_pdf_yolu();
    let yazma = html_pdf_yaz_uygulama(app, html, gecici.to_string_lossy().into_owned()).await;
    let sonuc = match yazma {
        Ok(()) => std::fs::read(&gecici).map_err(|e| format!("Üretilen PDF okunamadı: {e}")),
        Err(e) => Err(e),
    };
    let _ = std::fs::remove_file(&gecici);
    sonuc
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

    #[test]
    fn gecici_pdf_yolu_temp_altinda_ve_benzersiz() {
        let a = gecici_pdf_yolu();
        let b = gecici_pdf_yolu();
        assert_ne!(a, b);
        assert!(a.starts_with(std::env::temp_dir().join("HIZLITEST")));
        assert_eq!(a.extension().unwrap(), "pdf");
        assert!(a.parent().unwrap().is_dir());
    }
}
