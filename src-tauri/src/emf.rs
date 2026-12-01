//! Word'deki EMF/WMF resimlerini PNG'ye çevirir. Windows'un GDI'si metafile'ı beyaz zeminli
//! bir bitmap'e oynatır; bitmap saf Rust `png` kodlayıcısıyla sıkıştırılır.

#[derive(Debug, thiserror::Error)]
pub enum EmfHata {
    #[error("Resim EMF ya da WMF olarak okunamadı.")]
    Okunamadi,
    #[error("Resim boyutu geçersiz.")]
    Boyut,
    #[error("Windows resmi çizemedi.")]
    Cizim,
    #[error("PNG yazılamadı: {0}")]
    Png(String),
}

use windows::Win32::Foundation::RECT;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::DataExchange::{METAFILEPICT, SetWinMetaFileBits};

const EMF_IMZASI: u32 = 0x464D_4520; // " EMF"
const YERLESTIRILEBILIR_WMF: u32 = 0x9AC6_CDD7;

fn u32_le(veri: &[u8], konum: usize) -> Option<u32> {
    veri.get(konum..konum + 4).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
}

/// EMF ise doğrudan, WMF ise (yerleştirilebilir başlık atlanarak) EMF'ye çevrilerek açılır.
unsafe fn metafile_ac(veri: &[u8]) -> Result<HENHMETAFILE, EmfHata> {
    let emf = if u32_le(veri, 0) == Some(1) && u32_le(veri, 40) == Some(EMF_IMZASI) {
        unsafe { SetEnhMetaFileBits(veri) }
    } else if u32_le(veri, 0) == Some(YERLESTIRILEBILIR_WMF) {
        // Yerleştirilebilir başlık: sınır kutusu (birim) ve inç başına birim. Boyut 0,01 mm'ye çevrilip
        // METAFILEPICT ile verilir; verilmezse Windows ekran oranını kullanır ve resim bozulur.
        let i16_le = |k: usize| veri.get(k..k + 2).map(|b| i16::from_le_bytes([b[0], b[1]]) as i32);
        let (Some(sol), Some(ust), Some(sag), Some(alt), Some(inc)) = (i16_le(6), i16_le(8), i16_le(10), i16_le(12), i16_le(14))
        else {
            return Err(EmfHata::Okunamadi);
        };
        let inc = (inc as u16) as i32;
        let wmf = veri.get(22..).unwrap_or(&[]);
        if wmf.len() < 18 || inc == 0 {
            return Err(EmfHata::Okunamadi);
        }
        let resim = METAFILEPICT {
            mm: 8, // MM_ANISOTROPIC
            xExt: (((sag - sol).abs() as i64) * 2540 / inc as i64) as i32,
            yExt: (((alt - ust).abs() as i64) * 2540 / inc as i64) as i32,
            ..Default::default()
        };
        unsafe { SetWinMetaFileBits(wmf, None, Some(&resim)) }
    } else {
        if veri.len() < 18 {
            return Err(EmfHata::Okunamadi);
        }
        unsafe { SetWinMetaFileBits(veri, None, None) }
    };
    if emf.is_invalid() { Err(EmfHata::Okunamadi) } else { Ok(emf) }
}

/// Doğal boyut (96 DPI piksel) x2, en uzun kenar `azami_kenar` ile sınırlı.
unsafe fn hedef_boyut(emf: HENHMETAFILE, azami_kenar: u32) -> Result<(u32, u32), EmfHata> {
    let mut baslik = ENHMETAHEADER::default();
    let okunan = unsafe { GetEnhMetaFileHeader(emf, size_of::<ENHMETAHEADER>() as u32, Some(&mut baslik)) };
    if okunan == 0 {
        return Err(EmfHata::Okunamadi);
    }
    let cerceve = baslik.rclFrame; // 0,01 mm
    let (mut w, mut h) = (
        (cerceve.right - cerceve.left) as f64 / 100.0 / 25.4 * 96.0,
        (cerceve.bottom - cerceve.top) as f64 / 100.0 / 25.4 * 96.0,
    );
    if w < 1.0 || h < 1.0 {
        let s = baslik.rclBounds;
        (w, h) = ((s.right - s.left) as f64, (s.bottom - s.top) as f64);
    }
    if w < 1.0 || h < 1.0 {
        return Err(EmfHata::Boyut);
    }
    let olcek = (2.0_f64).min(azami_kenar as f64 / w.max(h));
    Ok((((w * olcek).round() as u32).max(1), ((h * olcek).round() as u32).max(1)))
}

/// Metafile'ı beyaz zeminli 32 bit bitmap'e oynatır, RGBA piksel döndürür.
unsafe fn ciz(emf: HENHMETAFILE, w: u32, h: u32) -> Result<Vec<u8>, EmfHata> {
    unsafe {
        let dc = CreateCompatibleDC(None);
        if dc.is_invalid() {
            return Err(EmfHata::Cizim);
        }
        let bilgi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w as i32,
                biHeight: -(h as i32), // yukarıdan aşağı
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut bitler: *mut core::ffi::c_void = std::ptr::null_mut();
        let sonuc = match CreateDIBSection(Some(dc), &bilgi, DIB_RGB_COLORS, &mut bitler, None, 0) {
            Ok(bmp) if !bitler.is_null() => {
                let eski = SelectObject(dc, bmp.into());
                let _ = PatBlt(dc, 0, 0, w as i32, h as i32, WHITENESS);
                let alan = RECT { left: 0, top: 0, right: w as i32, bottom: h as i32 };
                let cizildi = PlayEnhMetaFile(dc, emf, &alan).as_bool();
                let _ = GdiFlush();
                let bgra = std::slice::from_raw_parts(bitler as *const u8, (w * h * 4) as usize);
                let rgba: Vec<u8> = bgra.chunks_exact(4).flat_map(|p| [p[2], p[1], p[0], 255]).collect();
                SelectObject(dc, eski);
                let _ = DeleteObject(bmp.into());
                if cizildi { Ok(rgba) } else { Err(EmfHata::Cizim) }
            }
            _ => Err(EmfHata::Cizim),
        };
        let _ = DeleteDC(dc);
        sonuc
    }
}

fn png_yaz(rgba: &[u8], w: u32, h: u32) -> Result<Vec<u8>, EmfHata> {
    let mut cikti = Vec::new();
    let mut kodlayici = png::Encoder::new(&mut cikti, w, h);
    kodlayici.set_color(png::ColorType::Rgba);
    kodlayici.set_depth(png::BitDepth::Eight);
    let mut yazici = kodlayici.write_header().map_err(|e| EmfHata::Png(e.to_string()))?;
    yazici.write_image_data(rgba).map_err(|e| EmfHata::Png(e.to_string()))?;
    yazici.finish().map_err(|e| EmfHata::Png(e.to_string()))?;
    Ok(cikti)
}

/// EMF ya da WMF baytlarını PNG'ye çevirir. Doğal boyutun 2 katı, en uzun kenar `azami_kenar`'ı geçmez.
pub fn emf_png(veri: &[u8], azami_kenar: u32) -> Result<Vec<u8>, EmfHata> {
    if azami_kenar == 0 {
        return Err(EmfHata::Boyut);
    }
    unsafe {
        let emf = metafile_ac(veri)?;
        let sonuc = hedef_boyut(emf, azami_kenar).and_then(|(w, h)| ciz(emf, w, h).map(|p| (p, w, h)));
        let _ = DeleteEnhMetaFile(Some(emf));
        let (rgba, w, h) = sonuc?;
        png_yaz(&rgba, w, h)
    }
}

/// Word aktarma için: EMF/WMF baytlarını `data:image/png;base64,...` adresine çevirir (en uzun kenar 3000).
pub fn png_data_uri(veri: &[u8]) -> Result<String, String> {
    use base64::Engine;
    let png = emf_png(veri, 3000).map_err(|e| e.to_string())?;
    Ok(format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(png)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::core::PCWSTR;

    /// Sentetik EMF: 40 x 20 mm alana siyah dolu dikdörtgen.
    fn ornek_emf() -> Vec<u8> {
        unsafe {
            let cerceve = RECT { left: 0, top: 0, right: 4000, bottom: 2000 }; // 0,01 mm
            let dc = CreateEnhMetaFileW(None, PCWSTR::null(), Some(&cerceve), PCWSTR::null());
            assert!(!dc.is_invalid());
            let firca = GetStockObject(BLACK_BRUSH);
            SelectObject(dc, firca);
            let _ = Rectangle(dc, 10, 10, 120, 60);
            let emf = CloseEnhMetaFile(dc);
            let boyut = GetEnhMetaFileBits(emf, None);
            let mut veri = vec![0u8; boyut as usize];
            GetEnhMetaFileBits(emf, Some(&mut veri));
            let _ = DeleteEnhMetaFile(Some(emf));
            veri
        }
    }

    fn png_coz(png: &[u8]) -> (u32, u32, Vec<u8>) {
        let mut okuyucu = png::Decoder::new(std::io::Cursor::new(png)).read_info().unwrap();
        let mut tampon = vec![0; okuyucu.output_buffer_size().unwrap()];
        let bilgi = okuyucu.next_frame(&mut tampon).unwrap();
        assert_eq!(bilgi.color_type, png::ColorType::Rgba);
        tampon.truncate(bilgi.buffer_size());
        (bilgi.width, bilgi.height, tampon)
    }

    #[test]
    fn emf_png_imzali_ve_bos_degil() {
        let png = emf_png(&ornek_emf(), 1200).unwrap();
        assert_eq!(&png[..8], b"\x89PNG\r\n\x1a\n");
        let (w, h, piksel) = png_coz(&png);
        assert!(w > 0 && h > 0 && w.max(h) <= 1200, "{w}x{h}");
        assert!(piksel.chunks(4).any(|p| p[0] < 50 && p[1] < 50 && p[2] < 50), "koyu dikdörtgen yok");
        assert!(piksel.chunks(4).any(|p| p[0] > 200 && p[1] > 200 && p[2] > 200), "beyaz zemin yok");
    }

    #[test]
    fn azami_kenar_uygulanir() {
        let (w, h, _) = png_coz(&emf_png(&ornek_emf(), 100).unwrap());
        assert!(w.max(h) <= 100, "{w}x{h}");
    }

    /// Elle kurulmuş sentetik WMF (gömülü EMF yok, Word'deki gerçek WMF'ler gibi):
    /// 300 x 100 birimlik pencerede siyah dolu dikdörtgen.
    fn ham_wmf() -> Vec<u8> {
        let kayit = |islev: u16, parametre: &[u16]| {
            let mut k = Vec::new();
            k.extend_from_slice(&(3 + parametre.len() as u32).to_le_bytes());
            k.extend_from_slice(&islev.to_le_bytes());
            parametre.iter().for_each(|p| k.extend_from_slice(&p.to_le_bytes()));
            k
        };
        let govde = [
            kayit(0x020B, &[0, 0]),             // SETWINDOWORG y, x
            kayit(0x020C, &[100, 300]),         // SETWINDOWEXT y, x
            kayit(0x02FC, &[0, 0, 0, 0]),       // CREATEBRUSHINDIRECT: katı, siyah
            kayit(0x012D, &[0]),                // SELECTOBJECT 0
            kayit(0x041B, &[90, 290, 10, 10]),  // RECTANGLE alt, sağ, üst, sol
            kayit(0x0000, &[]),                 // EOF
        ]
        .concat();
        let toplam_kelime = (18 + govde.len()) as u32 / 2;
        let mut wmf = Vec::new();
        for k in [1u16, 9, 0x0300] {
            wmf.extend_from_slice(&k.to_le_bytes()); // tür, başlık boyu, sürüm
        }
        wmf.extend_from_slice(&toplam_kelime.to_le_bytes());
        wmf.extend_from_slice(&1u16.to_le_bytes()); // nesne sayısı
        wmf.extend_from_slice(&7u32.to_le_bytes()); // en büyük kayıt (kelime)
        wmf.extend_from_slice(&0u16.to_le_bytes());
        wmf.extend_from_slice(&govde);
        wmf
    }

    /// Sentetik yerleştirilebilir WMF: ham WMF'nin önüne 3 x 1 inçlik başlık eklenir.
    fn ornek_yerlestirilebilir_wmf() -> Vec<u8> {
        {
            let wmf = ham_wmf();
            let mut baslik: Vec<u8> = Vec::new();
            baslik.extend_from_slice(&0x9AC6_CDD7u32.to_le_bytes());
            for k in [0i16, 0, 0, 3000, 1000] {
                baslik.extend_from_slice(&k.to_le_bytes()); // hmf, sol, üst, sağ, alt
            }
            baslik.extend_from_slice(&1000u16.to_le_bytes()); // inç başına birim
            baslik.extend_from_slice(&0u32.to_le_bytes());
            let toplam = baslik.chunks(2).fold(0u16, |t, c| t ^ u16::from_le_bytes([c[0], c[1]]));
            baslik.extend_from_slice(&toplam.to_le_bytes());
            assert_eq!(baslik.len(), 22);
            baslik.extend_from_slice(&wmf);
            baslik
        }
    }

    #[test]
    fn yerlestirilebilir_wmf_oranini_korur() {
        let (w, h, piksel) = png_coz(&emf_png(&ornek_yerlestirilebilir_wmf(), 1200).unwrap());
        let oran = w as f64 / h as f64;
        assert!((oran - 3.0).abs() < 0.15, "oran {oran:.2} ({w}x{h}), 3 bekleniyordu");
        assert!(piksel.chunks(4).any(|p| p[0] < 50 && p[1] < 50 && p[2] < 50), "koyu dikdörtgen yok");
    }

    #[test]
    fn png_data_uri_uretir() {
        let uri = png_data_uri(&ornek_emf()).unwrap();
        assert!(uri.starts_with("data:image/png;base64,iVBORw0KGgo"), "{}", &uri[..40.min(uri.len())]);
    }

    #[test]
    fn png_data_uri_bozukta_turkce_hata() {
        assert_eq!(png_data_uri(b"bozuk").unwrap_err(), "Resim EMF ya da WMF olarak okunamadı.");
    }

    #[test]
    fn bozuk_girdi_hata_dondurur() {
        assert!(emf_png(b"emf degil", 1200).is_err());
        assert!(emf_png(&[], 1200).is_err());
    }
}
