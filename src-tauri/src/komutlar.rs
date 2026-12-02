//! İnce Tauri komutları: her biri Depo yöntemini çağırır, hatayı Türkçe metne çevirir.
//! Komut adları `src/lib/depo.ts` ile birebir aynıdır.
use std::sync::Mutex;

use tauri::{AppHandle, State};

use crate::depo::tipler::*;
use crate::depo::{Depo, DepoHata};

pub type DepoDurumu = Mutex<Depo>;

/// Veri klasörü (güvenlik yedekleri bunun altındaki `otomatik-yedekler` klasörüne yazılır).
pub struct VeriKlasoru(pub std::path::PathBuf);

#[tauri::command]
pub fn yedek_al(depo: State<'_, DepoDurumu>, hedef: String) -> Cevap<()> {
    ile(&depo, |d| d.yedek_al(std::path::Path::new(&hedef)))
}

#[tauri::command]
pub fn yedek_ozeti(kaynak: String) -> Cevap<YedekOzeti> {
    crate::depo::yedek::yedek_ozeti(std::path::Path::new(&kaynak)).map_err(metin)
}

#[tauri::command]
pub fn geri_yukle(depo: State<'_, DepoDurumu>, klasor: State<'_, VeriKlasoru>, kaynak: String) -> Cevap<String> {
    ile_mut(&depo, |d| {
        let guvenlik = d.geri_yukle(std::path::Path::new(&kaynak), &klasor.0.join("otomatik-yedekler"))?;
        Ok(guvenlik.display().to_string())
    })
}

#[tauri::command]
pub fn yedek_durumu(depo: State<'_, DepoDurumu>) -> Cevap<YedekDurumu> {
    ile(&depo, |d| d.yedek_durumu())
}

/// Ayarlar ekranında gösterilir: taşınabilir sürüm gerçekten exe'nin yanına mı yazıyor, görülsün.
#[tauri::command]
pub fn veri_klasoru_yolu(klasor: State<'_, VeriKlasoru>) -> String {
    klasor.0.display().to_string()
}
type Cevap<T> = Result<T, String>;

pub fn metin(e: DepoHata) -> String {
    e.to_string()
}

fn ile<T>(depo: &State<'_, DepoDurumu>, f: impl FnOnce(&Depo) -> Result<T, DepoHata>) -> Cevap<T> {
    ile_mut(depo, |d| f(d))
}

fn ile_mut<T>(depo: &State<'_, DepoDurumu>, f: impl FnOnce(&mut Depo) -> Result<T, DepoHata>) -> Cevap<T> {
    let mut depo = depo.lock().map_err(|_| "Veritabanı kilitli kaldı; programı yeniden başlatın.".to_string())?;
    f(&mut depo).map_err(metin)
}

#[tauri::command]
pub fn ders_listele(depo: State<'_, DepoDurumu>) -> Cevap<Vec<Ders>> {
    ile(&depo, |d| d.ders_listele())
}

#[tauri::command]
pub fn ders_ekle(depo: State<'_, DepoDurumu>, ad: String) -> Cevap<Ders> {
    ile(&depo, |d| d.ders_ekle(&ad))
}

#[tauri::command]
pub fn konu_listele(depo: State<'_, DepoDurumu>, ders_id: i64) -> Cevap<Vec<Konu>> {
    ile(&depo, |d| d.konu_listele(ders_id))
}

#[tauri::command]
pub fn konu_ekle(depo: State<'_, DepoDurumu>, ders_id: i64, ad: String) -> Cevap<Konu> {
    ile(&depo, |d| d.konu_ekle(ders_id, &ad))
}

#[tauri::command]
pub fn ders_yeniden_adlandir(depo: State<'_, DepoDurumu>, id: i64, ad: String) -> Cevap<()> {
    ile(&depo, |d| d.ders_yeniden_adlandir(id, &ad))
}

#[tauri::command]
pub fn konu_yeniden_adlandir(depo: State<'_, DepoDurumu>, id: i64, ad: String) -> Cevap<()> {
    ile(&depo, |d| d.konu_yeniden_adlandir(id, &ad))
}

#[tauri::command]
pub fn soru_listele(depo: State<'_, DepoDurumu>, ders_id: i64, sik_sayisi: Option<u8>) -> Cevap<Vec<Soru>> {
    ile(&depo, |d| d.soru_listele(ders_id, sik_sayisi))
}

#[tauri::command]
pub fn soru_kaydet(depo: State<'_, DepoDurumu>, girdi: SoruGirdi) -> Cevap<i64> {
    ile(&depo, |d| d.soru_kaydet(&girdi))
}

#[tauri::command]
pub fn soru_toplu_kaydet(depo: State<'_, DepoDurumu>, girdiler: Vec<SoruGirdi>, gruplar: Option<Vec<GrupTanimi>>) -> Cevap<Vec<i64>> {
    ile(&depo, |d| d.soru_toplu_kaydet_gruplu(&girdiler, &gruplar.unwrap_or_default()))
}

#[tauri::command]
pub fn grup_olustur(depo: State<'_, DepoDurumu>, ders_id: i64, ortak_html: String, soru_idler: Vec<i64>) -> Cevap<i64> {
    ile(&depo, |d| d.grup_olustur(ders_id, &ortak_html, &soru_idler))
}

#[tauri::command]
pub fn grup_coz(depo: State<'_, DepoDurumu>, grup_id: i64) -> Cevap<()> {
    ile(&depo, |d| d.grup_coz(grup_id))
}

/// Word'deki EMF/WMF resmi PNG data adresine çevirir (ağ yok, Windows GDI).
#[tauri::command]
pub async fn resim_png_yap(veri: Vec<u8>) -> Cevap<String> {
    tauri::async_runtime::spawn_blocking(move || crate::emf::png_data_uri(&veri))
        .await
        .map_err(|e| format!("Resim çevrilemedi: {e}"))?
}

#[tauri::command]
pub fn soru_sil(depo: State<'_, DepoDurumu>, id: i64) -> Cevap<()> {
    ile(&depo, |d| d.soru_sil(id))
}

#[tauri::command]
pub fn soru_toplu_sil(depo: State<'_, DepoDurumu>, idler: Vec<i64>) -> Cevap<usize> {
    ile(&depo, |d| d.soru_toplu_sil(&idler))
}

#[tauri::command]
pub fn sinav_kaydet(depo: State<'_, DepoDurumu>, girdi: SinavGirdi) -> Cevap<i64> {
    ile(&depo, |d| d.sinav_kaydet(&girdi))
}

#[tauri::command]
pub fn sinav_listele(depo: State<'_, DepoDurumu>) -> Cevap<Vec<SinavOzet>> {
    ile(&depo, |d| d.sinav_listele())
}

#[tauri::command]
pub fn sinav_getir(depo: State<'_, DepoDurumu>, id: i64) -> Cevap<SinavKaydi> {
    ile(&depo, |d| d.sinav_getir(id))
}

#[tauri::command]
pub fn ayar_getir(depo: State<'_, DepoDurumu>) -> Cevap<KapakAlanlari> {
    ile(&depo, |d| d.ayar_getir())
}

#[tauri::command]
pub fn ayar_kaydet(depo: State<'_, DepoDurumu>, kapak: KapakAlanlari) -> Cevap<()> {
    ile(&depo, |d| d.ayar_kaydet(&kapak))
}

pub fn dosya_yaz_diske(hedef: &std::path::Path, veri: &[u8]) -> Result<(), String> {
    if veri.is_empty() {
        return Err("Boş dosya yazılamaz.".into());
    }
    std::fs::write(hedef, veri).map_err(|e| format!("Dosya yazılamadı ({}): {e}", hedef.display()))
}

#[tauri::command]
pub async fn html_pdf_yaz(app: AppHandle, html: String, hedef: String) -> Cevap<()> {
    crate::pdf::html_pdf_yaz_uygulama(app, html, hedef).await
}

#[tauri::command]
pub async fn html_pdf_baytlari(app: AppHandle, html: String) -> Cevap<Vec<u8>> {
    crate::pdf::html_pdf_baytlari_uygulama(app, html).await
}

#[tauri::command]
pub fn dosya_yaz(hedef: String, veri: Vec<u8>) -> Cevap<()> {
    dosya_yaz_diske(std::path::Path::new(&hedef), &veri)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hata_metni_turkce() {
        assert_eq!(metin(DepoHata::DogruSikSayisi), "Her soruda tam olarak bir doğru şık olmalı.");
        assert_eq!(metin(DepoHata::BosAd), "Ad boş olamaz.");
    }

    #[test]
    fn komut_girdisi_camel_case_cozulur() {
        let json = r#"{"id":null,"dersId":1,"konuId":null,"kokHtml":"<p>a</p>","secenekler":[{"html":"x","dogru":true}],
            "siklariKaristirma":true,"grupId":null,"grupSira":null}"#;
        let g: SoruGirdi = serde_json::from_str(json).unwrap();
        assert_eq!((g.ders_id, g.kok_html.as_str()), (1, "<p>a</p>"));
    }

    #[test]
    fn dosya_yaz_diske_yazar_ve_bos_veriyi_reddeder() {
        let dir = tempfile::tempdir().unwrap();
        let yol = dir.path().join("paket.zip");
        assert_eq!(dosya_yaz_diske(&yol, &[]), Err("Boş dosya yazılamaz.".into()));
        assert!(!yol.exists());
        dosya_yaz_diske(&yol, b"PK\x03\x04").unwrap();
        assert_eq!(std::fs::read(&yol).unwrap(), b"PK\x03\x04");
    }
}
