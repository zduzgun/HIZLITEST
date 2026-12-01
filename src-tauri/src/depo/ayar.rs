use super::tipler::KapakAlanlari;
use super::{Depo, Sonuc};

pub fn varsayilan_kapak() -> KapakAlanlari { todo!() }

impl Depo {
    pub fn ayar_getir(&self) -> Sonuc<KapakAlanlari> { todo!() }
    pub fn ayar_kaydet(&self, _k: &KapakAlanlari) -> Sonuc<()> { todo!() }
}
