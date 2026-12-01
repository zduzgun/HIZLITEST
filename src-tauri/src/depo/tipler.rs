//! Ortak veri tipleri. `src/lib/tipler.ts` ile alan adları birebir aynıdır (serde camelCase).
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Secenek {
    pub html: String,
    pub dogru: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Ders {
    pub id: i64,
    pub ad: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Konu {
    pub id: i64,
    pub ders_id: i64,
    pub ad: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Soru {
    pub id: i64,
    pub ders_id: i64,
    pub konu_id: Option<i64>,
    pub kok_html: String,
    pub secenekler: Vec<Secenek>,
    pub siklari_karistirma: bool,
    pub grup_id: Option<i64>,
    pub grup_sira: Option<i64>,
    pub grup_ortak_html: Option<String>,
    /// Bu dersin sınavları içinde en yeni sınav = 1.
    pub son_kullanim_sirasi: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SoruGirdi {
    pub id: Option<i64>,
    pub ders_id: i64,
    pub konu_id: Option<i64>,
    pub kok_html: String,
    pub secenekler: Vec<Secenek>,
    pub siklari_karistirma: bool,
    pub grup_id: Option<i64>,
    pub grup_sira: Option<i64>,
}

/// Yedek dosyasının içeriği (geri yüklemeden önce hocaya gösterilir).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YedekOzeti {
    pub ders_sayisi: i64,
    pub soru_sayisi: i64,
    pub sinav_sayisi: i64,
    pub sema_surumu: i64,
}

/// Açılış hatırlatmasının girdisi (zamanlar SQLite UTC biçiminde).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YedekDurumu {
    pub son_yedek: Option<String>,
    pub soru_sayisi: i64,
    pub en_eski_soru: Option<String>,
}

/// Toplu kayıtta bir soru grubu: `indeksler` aynı istekteki girdilere göre (grup sırası bu sıradır).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GrupTanimi {
    pub ortak_html: String,
    pub indeksler: Vec<usize>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EvrakSoru {
    pub kaynak_soru_id: Option<i64>,
    pub kok_html: String,
    pub secenekler: Vec<Secenek>,
    pub siklari_karistirma: bool,
    pub grup_anahtari: Option<String>,
    pub grup_sira: Option<i64>,
    pub grup_ortak_html: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KitapcikOge {
    pub soru_sira: usize,
    pub sik_dizilimi: Vec<usize>,
    pub dogru_harf: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Kitapcik {
    pub harf: String,
    pub ogeler: Vec<KitapcikOge>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KapakAlanlari {
    pub ust_satirlar: Vec<String>,
    pub sinav_adi: String,
    pub tarih: String,
    pub sure_dakika: i64,
    pub yonergeler: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SinavGirdi {
    pub ders_id: i64,
    pub ad: String,
    pub tarih: String,
    pub sure_dakika: i64,
    pub kapak: KapakAlanlari,
    pub sik_sayisi: u8,
    pub sorular: Vec<EvrakSoru>,
    pub kitapciklar: Vec<Kitapcik>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SinavOzet {
    pub id: i64,
    pub ders_ad: String,
    pub ad: String,
    pub tarih: String,
    pub kitapcik_sayisi: i64,
    pub soru_sayisi: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SinavKaydi {
    #[serde(flatten)]
    pub girdi: SinavGirdi,
    pub id: i64,
    pub ders_ad: String,
    pub olusturma: String,
}
