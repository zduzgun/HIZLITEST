use super::tipler::{Ders, Konu};
use super::{Depo, Sonuc};

impl Depo {
    pub fn ders_listele(&self) -> Sonuc<Vec<Ders>> { todo!() }
    pub fn ders_ekle(&self, _ad: &str) -> Sonuc<Ders> { todo!() }
    pub fn konu_listele(&self, _ders_id: i64) -> Sonuc<Vec<Konu>> { todo!() }
    pub fn konu_ekle(&self, _ders_id: i64, _ad: &str) -> Sonuc<Konu> { todo!() }
}
