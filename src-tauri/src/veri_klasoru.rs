//! Veri klasörü: %APPDATA%\HIZLITEST. Veritabanı burada `hizlitest.db` olarak durur.
use std::path::{Path, PathBuf};

pub const KLASOR_ADI: &str = "HIZLITEST";
pub const VERITABANI: &str = "hizlitest.db";

/// `kok` altında HIZLITEST klasörünü (yoksa oluşturarak) döndürür.
pub fn veri_klasoru_kok(kok: &Path) -> std::io::Result<PathBuf> {
    klasoru_olustur(kok.join(KLASOR_ADI))
}

/// Klasörü oluşturur; olmazsa hata, kullanıcıya gösterilebilsin diye klasörün yolunu içerir.
fn klasoru_olustur(klasor: PathBuf) -> std::io::Result<PathBuf> {
    std::fs::create_dir_all(&klasor)
        .map_err(|e| std::io::Error::new(e.kind(), format!("{} klasörü oluşturulamadı: {e}", klasor.display())))?;
    Ok(klasor)
}

/// Taşınabilir sürümde exe'nin yanında duran işaret dosyası.
pub const TASINABILIR_ISARETI: &str = "tasinabilir.txt";
/// Taşınabilir sürümde verinin tutulduğu, exe'nin yanındaki klasör.
pub const TASINABILIR_KLASOR: &str = "HIZLITEST-veri";

/// Exe'nin yanında `tasinabilir.txt` varsa `<exe klasörü>\HIZLITEST-veri`, yoksa `<appdata>\HIZLITEST`.
pub fn veri_klasoru_sec(exe_klasoru: Option<&Path>, appdata: Option<&Path>) -> std::io::Result<PathBuf> {
    if let Some(exe) = exe_klasoru {
        if exe.join(TASINABILIR_ISARETI).is_file() {
            return klasoru_olustur(exe.join(TASINABILIR_KLASOR));
        }
    }
    let appdata = appdata.ok_or_else(|| std::io::Error::new(std::io::ErrorKind::NotFound, "APPDATA tanımlı değil"))?;
    veri_klasoru_kok(appdata)
}

/// Çalışan programın veri klasörü: taşınabilirse exe'nin yanı, değilse %APPDATA%\HIZLITEST.
pub fn veri_klasoru() -> std::io::Result<PathBuf> {
    let exe = std::env::current_exe().ok().and_then(|p| p.parent().map(Path::to_path_buf));
    let appdata = std::env::var_os("APPDATA").map(PathBuf::from);
    veri_klasoru_sec(exe.as_deref(), appdata.as_deref())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tasinabilir_isaret_varsa_exe_yaninda() {
        let exe = tempfile::tempdir().unwrap();
        let appdata = tempfile::tempdir().unwrap();
        std::fs::write(exe.path().join(TASINABILIR_ISARETI), "").unwrap();
        let k = veri_klasoru_sec(Some(exe.path()), Some(appdata.path())).unwrap();
        assert_eq!(k, exe.path().join(TASINABILIR_KLASOR));
        assert!(k.is_dir());
        assert!(!appdata.path().join(KLASOR_ADI).exists(), "taşınabilir sürüm %APPDATA%'ya yazmamalı");
    }

    #[test]
    fn isaret_yoksa_appdata() {
        let exe = tempfile::tempdir().unwrap();
        let appdata = tempfile::tempdir().unwrap();
        assert_eq!(veri_klasoru_sec(Some(exe.path()), Some(appdata.path())).unwrap(), appdata.path().join(KLASOR_ADI));
    }

    #[test]
    fn klasor_olusturulamazsa_hata_yolu_soyler() {
        // Yazma korumalı USB bellek gibi: veri klasörü oluşturulamaz (burada aynı adda bir dosya engelliyor).
        let exe = tempfile::tempdir().unwrap();
        std::fs::write(exe.path().join(TASINABILIR_ISARETI), "").unwrap();
        std::fs::write(exe.path().join(TASINABILIR_KLASOR), "dosya").unwrap();
        let hata = veri_klasoru_sec(Some(exe.path()), None).unwrap_err().to_string();
        assert!(hata.contains(&exe.path().join(TASINABILIR_KLASOR).display().to_string()), "{hata}");
    }

    #[test]
    fn appdata_yoksa_hata() {
        assert!(veri_klasoru_sec(None, None).is_err());
    }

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
