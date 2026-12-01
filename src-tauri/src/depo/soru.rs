use super::tipler::{Soru, SoruGirdi};
use super::{Depo, Sonuc};

impl Depo {
    pub fn soru_listele(&self, _ders_id: i64, _sik_sayisi: Option<u8>) -> Sonuc<Vec<Soru>> { todo!() }
    pub fn soru_kaydet(&self, _girdi: &SoruGirdi) -> Sonuc<i64> { todo!() }
    pub fn soru_sil(&self, _id: i64) -> Sonuc<()> { todo!() }
}
