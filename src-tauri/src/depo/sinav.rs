use super::tipler::{SinavGirdi, SinavKaydi, SinavOzet};
use super::{Depo, Sonuc};

impl Depo {
    pub fn sinav_kaydet(&self, _girdi: &SinavGirdi) -> Sonuc<i64> { todo!() }
    pub fn sinav_listele(&self) -> Sonuc<Vec<SinavOzet>> { todo!() }
    pub fn sinav_getir(&self, _id: i64) -> Sonuc<SinavKaydi> { todo!() }
}
