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

/// EMF ya da WMF baytlarını PNG'ye çevirir. Doğal boyutun 2 katı, en uzun kenar `azami_kenar`'ı geçmez.
pub fn emf_png(_emf: &[u8], _azami_kenar: u32) -> Result<Vec<u8>, EmfHata> {
    todo!()
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::Win32::Foundation::RECT;
    use windows::Win32::Graphics::Gdi::*;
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

    #[test]
    fn bozuk_girdi_hata_dondurur() {
        assert!(emf_png(b"emf degil", 1200).is_err());
        assert!(emf_png(&[], 1200).is_err());
    }
}
