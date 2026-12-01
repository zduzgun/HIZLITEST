//! Veri klasörü: %APPDATA%\HIZLITEST. Veritabanı burada `hizlitest.db` olarak durur.
use std::path::{Path, PathBuf};

pub const KLASOR_ADI: &str = "HIZLITEST";
pub const VERITABANI: &str = "hizlitest.db";

/// `kok` altında HIZLITEST klasörünü (yoksa oluşturarak) döndürür.
pub fn veri_klasoru_kok(kok: &Path) -> std::io::Result<PathBuf> {
    let klasor = kok.join(KLASOR_ADI);
    std::fs::create_dir_all(&klasor)?;
    Ok(klasor)
}

/// %APPDATA%\HIZLITEST
pub fn veri_klasoru() -> std::io::Result<PathBuf> {
    let appdata = std::env::var_os("APPDATA")
        .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::NotFound, "APPDATA tanımlı değil"))?;
    veri_klasoru_kok(Path::new(&appdata))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kok_altinda_olusturulur() {
        let gecici = tempfile::tempdir().unwrap();
        let k = veri_klasoru_kok(gecici.path()).unwrap();
        assert_eq!(k, gecici.path().join("HIZLITEST"));
        assert!(k.is_dir());
        assert_eq!(veri_klasoru_kok(gecici.path()).unwrap(), k, "ikinci çağrı da çalışır");
    }

    #[test]
    fn appdata_altinda() {
        let k = veri_klasoru().unwrap();
        assert_eq!(k, PathBuf::from(std::env::var_os("APPDATA").unwrap()).join("HIZLITEST"));
    }
}
