# HIZLITEST v1 tasarımı

Tarih: 01.12.2026
Durum: taslak, kullanıcı onayı bekliyor (bağımsız inceleme yapıldı, bulguları işlendi)

## 1. Amaç ve neden

HIZLITEST, öğretim üyelerinin kendi dersleri için çoktan seçmeli sınav hazırladığı bir Windows masaüstü programıdır. Hoca sorularını girer ya da Word'den aktarır, kişisel bir havuzda biriktirir, sınav için soru seçer ve soru ile şık sırası karıştırılmış A-D kitapçıklarını, cevap anahtarıyla birlikte PDF olarak alır.

Neden: MediCalender tek bir fakültenin (Tıp, Dönem I) kurul sistemine göre kurulu, sunucu, hesap ve rol yönetimi gerektiriyor. Diğer fakültelerde ders ders sınav yapan bir hocanın buna ihtiyacı yok. Kendi bilgisayarına kurup hemen kullanabileceği, internet ve hesap istemeyen küçük bir araç istiyor. MediCalender'da bu işin çekirdeği (Word ayrıştırma, kitapçık karıştırma, Türkçe PDF) zaten yazılmış ve gerçek dosyalarla sınanmış durumda.

## 2. Kullanıcı ve bağlam

- Birincil hedef: Diş Hekimliği Fakültesi 1. ve 2. sınıf dersleri (Anatomi, Biyokimya, Histoloji, Fizyoloji gibi temel bilimler; Tıp Dönem I-II'ye çok yakın).
- Fakülte sistemi: sınavlar ders ders yapılır. Her hoca kendi dersinin sınavını baştan sona kendisi hazırlar. Birden çok dersin sorularını tek sınavda birleştirme yoktur.
- Kullanım: hocanın kendi Windows 11 bilgisayarı, tek kullanıcı. Hesap yok, sunucu yok, internet gerekmez.

## 3. Hedefler, hedef dışı, anti-hedefler

**Hedefler (v1)**

1. Soru girişi: kök, 4 ya da 5 şık, tek doğru cevap. Kökte resim ve tablo olabilir.
2. Word'den aktarma (.docx) ve düz metin yapıştırma; ayrıştırılan sorular önizlemede düzeltilip havuza eklenir. Birden çok Word dosyası tek seferde bırakılabilir ("Word havuzu", bkz. 7.7).
3. Kişisel soru havuzu: ders ve konu etiketiyle, arama ve süzme.
4. Sınav hazırlama: havuzdan elle seçme ve konu bazında istenen sayıda rastgele doldurma.
5. Kitapçık üretimi: 1-5 kitapçık (A-E, varsayılan A-D), her kitapçıkta soru sırası ve şık sırası bağımsız karıştırılır.
6. PDF çıktısı: kapaklı kitapçıklar ve her kitapçığın cevap anahtarı.
7. Hazırlanan sınav kaydedilir; aynı kitapçıklar daha sonra birebir yeniden basılabilir.

**Hedef dışı (v1'de yok, iç yapı yer bırakır)**

- Optik okuma, puanlama, madde analizi.
- Birden çok hocanın sorularını birleştirme.
- Hesap, sunucu, bulut eşitleme, çok kullanıcı.
- Yapay zekâ destekli öneri ya da etiketleme.
- Otomatik güncelleme.

**Anti-hedefler (teknik olarak çalışsa bile başarısızlık sayılır)**

- Program internete bağlanmaya çalışıyorsa ya da bir şey için internete ihtiyaç duyuyorsa.
- Kurulum yönetici (admin) yetkisi istiyorsa: üniversite bilgisayarlarında hocaların çoğunda bu yetki yok.
- Hoca, bilgisayarı bozulunca ya da değişince bütün havuzunu kaybediyorsa.
- Kitapçıklar sınavdan sınava aynı karıştırma desenini tekrarlıyorsa (MediCalender'da bulunup kapatılan sabit tohum hatası).
- Türkçe karakterler PDF'te bozuk çıkıyorsa.

## 4. Kısıtlar

- Platform: Windows 11, WebView2 (sistemde hazır).
- KVKK: öğrenci verisi v1'de hiç yok. Depoya ve test dosyalarına gerçek öğrenci verisi ya da gerçek sınav dosyası girmez; testler sentetik verilerle yazılır.
- Arayüz dili Türkçe.
- Depo konumu `D:\BULUT_DEPO\PROJE\HIZLITEST` (kullanıcı kararı). Bu klasör YandexDisk ile eşitleniyor; derleme çıktıları (`node_modules`, `src-tauri/target`) büyük ve sık değişen dosyalar olduğundan eşitleme yükü ve `.git` kilitlenmesi riski var (bkz. bölüm 10).
- GitHub: `zduzgun/HIZLITEST`, gizli depo.

## 5. Yaklaşımlar

| Yol | Ne | Artı | Eksi |
| --- | --- | --- | --- |
| **1. Tauri: Rust dış katman + TypeScript (seçildi)** | Pencere, kurulum, dosya, veritabanı ve Windows'a özgü işler Rust'ta; ekranlar ve iş mantığı TypeScript'te | MediCalender'ın gerçek dosyalarla sınanmış Word ayrıştırıcısı (yaklaşık 1.300 satır ve yardımcıları) taşınır; kurulum yaklaşık 10 MB; EMF resimleri Windows'un kendi grafik kütüphanesiyle çevrilebilir | İki dil; Rust ve C++ derleme araçlarının kurulması gerekir |
| 2. Tamamen Rust (egui/iced, typst) | Her şey Rust | Tek dil, tek .exe, typst ile çok iyi Türkçe dizgi | Word ayrıştırıcının sıfırdan yazılması gerekir; gerçek dosyalarda tek tek bulunmuş kuralların yeniden bulunması haftalar alır; hız kazancı bu ölçekte hissedilmez |
| 3. Electron | Node + Chromium, TypeScript kodu olduğu gibi | En kolay kod taşıma | Kurulum 100 MB'ı aşar, Rust yok |

Kullanıcı 1. yolu seçti. Gerekçe: Rust'ın bu araçtaki gerçek kazançları (küçük kurulum, Windows entegrasyonu, sağlam dış katman) 1. yolda zaten var; tamamen Rust'ın bedeli ayrıştırıcıyı baştan yazmak. İleride bir parça Rust'a parça parça taşınabilir.

## 6. Kullanıcının verdiği kararlar

- MediCalender'dan bağımsız, başka fakültelerin hocaları için ayrı ürün.
- Hocanın kendi bilgisayarında, tek başına kullandığı masaüstü programı.
- v1 kapsamı: soru girişi ve Word aktarma, kişisel havuz, soru seçimi, A-D kitapçık (soru ve şık karıştırma), cevap anahtarı PDF'i.
- Hedef: Diş Hekimliği 1. ve 2. sınıf.
- Sınavlar ders ders, tek hoca hazırlar.
- Teknoloji: Tauri (1. yol).
- Depo `D:\BULUT_DEPO\PROJE\HIZLITEST`, GitHub'da.
- Fikri haklar: MediCalender'ın fikri hakları kullanıcıya ait; kodun HIZLITEST'e kopyalanmasında sakınca yok.
- Ortak metne ya da şekle bağlı soru grupları ("5-7. soruları aşağıdaki metne göre yanıtlayınız") seçenek olarak desteklenir, ama nadir kullanılacak. Arayüzde öne çıkarılmaz.

## 7. Tasarım

### 7.1 Mimari

```
HIZLITEST
├─ src/            TypeScript + React (Vite)   ekranlar, ayrıştırma, karıştırma, PDF
└─ src-tauri/      Rust (Tauri 2)              veritabanı, dosya, yedek, EMF çevirme, kurulum
```

TypeScript, Rust'a Tauri komutlarıyla (`invoke`) ulaşır. Veritabanına yalnız Rust dokunur; ekran doğrudan SQL yazmaz.

### 7.2 MediCalender'dan taşınacaklar

Kopyalanarak taşınır (ortak paket kurulmaz; iki ürün bağımsız gelişir).

| MediCalender modülü | Satır | HIZLITEST'teki hali |
| --- | --- | --- |
| `soru-parse.ts`, `soru-parse-html.ts`, `soru-belge-yapisi.ts`, `soru-aday-tanima.ts`, `soru-belge-sinirlari.ts`, `soru-simge.ts` | ~1.300 | Neredeyse aynen; `DOMParser` WebView'da hazır |
| `sinav-evrak.server.ts` + `sinav-evrak.ts` | ~150 | Yeniden yazılır: `node:crypto` yerine `crypto.getRandomValues`; soru sırası da karıştırılır (MediCalender yalnız şıkları karıştırır) |
| `sinav-pdf.ts` | ~500 | Kitapçık düzeni ve sayfa bölme kuralları için başvuru olarak okunur; PDF üretimi HTML/CSS ile yeniden yapılır (bkz. 7.6) |
| `pdf-arial.ts` | - | Taşınmaz: yalnız Türkçe alt küme, Yunan harfi ve µ içermiyor. Yerine tam karakter kümeli açık lisanslı yazı tipi (bkz. 7.6) |
| `docx-soru-hazirlik.ts`, `docx-sutun-duzeni.ts`, `soru-aktarim-onizleme.ts`, `upload-security.ts` | - | Word aktarma bunlara da bağlı; taşınır (sunucuya özgü kısımlar çıkarılır) |
| İlgili sözleşme testleri | - | Sentetik girdilerle taşınır |
| Word aktarma ekranındaki mammoth kullanımı (`soru-ice-aktar.tsx`) | - | Mantığı alınır; ekran yeniden yazılır |

Taşınmayanlar: Supabase, sunucu uçları, roller, kurul, UÇEP, optik, madde analizi.

### 7.3 Veri modeli (SQLite, `%APPDATA%\HIZLITEST\hizlitest.db`)

- `ders` (ad, kod isteğe bağlı)
- `konu` (ders, ad)
- `soru_grubu` (ders, ortak metin HTML'i, resimler): nadir kullanılan ortak metin/şekil grupları
- `soru` (ders, konu, kök metni, kök HTML, şık sayısı, `siklari_karistirma` bayrağı, grup ve grup içi sıra (boş olabilir), oluşturma ve güncelleme zamanı)
- `secenek` (soru, sıra, metin HTML'i, doğru mu)
- Resimler ayrı tabloda değil, kök ve ortak metin HTML'inin içinde `data:` adresi olarak saklanır (uygulama planında sadeleştirildi; amaç aynı: her şey tek veritabanı dosyasında, yedek tek dosya).
- `sinav` (ders, ad, tarih, süre, kapak alanları, şık sayısı, kitapçık sayısı, oluşturma zamanı)
- `sinav_soru` (sınav, sıra, kaynak soru, **soru içeriğinin anlık kopyası**: kök HTML, şıklar, doğru şık, resimler)
- `kitapcik` (sınav, harf)
- `kitapcik_soru` (kitapçık, sıra, sınav sorusu, şık dizilimi, doğru harf)
- `ayar` (kurum, fakülte, kapak varsayılanları)

Sınav kaydı değişmezdir: soruların o anki içeriği sınava kopyalanır, kitapçıklar da (tohum değil) saklanır. Havuzdaki bir soru sonradan düzeltilir ya da silinirse eski sınav yine ilk basıldığı gibi yeniden basılır. Kaynak soru bağlantısı yalnız "hangi sınavda kullanıldı" bilgisi içindir; soru silinince bağlantı boşalır, sınav bozulmaz. Bu yapı ileride optik okuma ve madde analizine (her kitapçık sorusunun kaynak soruya eşlenmesi) doğrudan zemin olur.

### 7.4 Ekranlar ve akış

1. **Havuz:** ders seç, soruları listele, konuya göre süz, ara, düzenle, sil.
2. **Soru ekle / aktar:** zengin metin kutusu (resim ve tablo yapıştırma) veya .docx yükleme; ayrıştır, önizle, eksik/şüpheli soruları sarı göster, doğru şıkkı düzelt, havuza ekle. Anahtar bulunamazsa doğru cevap varsayılan A olur ve uyarı gösterilir (MediCalender kuralı).
3. **Sınav hazırla:** ders ve şık sayısını (4 ya da 5) seç; yalnız o şık sayısındaki sorular listelenir. Soruları işaretle veya konu bazında "N soru rastgele doldur". Her soruda "son kullanıldığı sınav" görünür; rastgele doldurmada "son N sınavda kullanılanları hariç tut" seçeneği vardır (varsayılan açık, N = 2). Kitapçık sayısını ve kapak alanlarını gir, "Kitapçıkları oluştur".
4. **Sınavlarım:** kayıtlı sınavlar, PDF'i yeniden indir.
5. **Ayarlar ve yedek:** kurum bilgileri, havuzu dosyaya yedekle, yedekten geri yükle.

### 7.5 Kitapçık karıştırma

- Her kitapçık kendi rastgele tohumunu `crypto.getRandomValues` ile alır; aynı seçim iki kez üretildiğinde farklı kitapçıklar çıkar.
- Soru sırası ve şık sırası her kitapçıkta bağımsız karıştırılır.
- `siklari_karistirma` işaretli sorularda şıklar yerinde kalır ("Yukarıdakilerin hepsi", "I ve II" gibi şıklar için).
- **Soru grupları:** bir gruptaki sorular kitapçıkta tek blok olarak yer değiştirir; grup içindeki sıra korunur, şıklar yine karıştırılır. Ortak metin bloğun başına basılır ve "X-Y. soruları aşağıdaki metne göre yanıtlayınız" ibaresindeki numaralar her kitapçıkta gerçek numaralarla yeniden yazılır. Rastgele doldurmada grup ya bütün olarak alınır ya hiç alınmaz.
- **Grup oluşturma (nadir, sade arayüz):** Word aktarmada ayrıştırıcı ortak aralığı (`ortakSoruAraligi`) bulursa önizlemede "grup olarak sakla" önerilir; havuzda birkaç soru seçip "grup yap" ile de kurulabilir. Grup kullanmayan hoca bu seçenekleri görmeden çalışabilir.
- Her kitapçığın cevap anahtarı ayrı üretilir; ayrıca kitapçık sorusu ile havuzdaki kaynak soru arasındaki eşleme saklanır.

### 7.6 PDF

- **Biçim korunur, kökte de şıklarda da:** kalın ve altı çizili ("DEĞİLDİR", "YANLIŞTIR"), italik, alt ve üst simge (H₂O, Ca²⁺), Yunan harfleri ve özel simgeler (α-heliks, β-tabaka, µm). Temel bilim sorularında bunlar olağan; düz metne inmesi yanlış soru basmak demektir.
- **Üretim yolu:** kitapçık HTML/CSS olarak kurulur ve WebView2'nin PDF'e yazdırma özelliğiyle PDF'e çevrilir (Rust tarafından çağrılır). Böylece ekrandaki biçim PDF'e birebir geçer; MediCalender'daki elle konumlandırmalı jsPDF yolu (yalnız düz kök metni ve resim/tablo destekliyor) bırakılır. Bu, Word EMF çevirmesiyle birlikte ilk teknik doğrulamadır. Çalışmazsa yedek yol: jsPDF + zengin metin çizici, aynı biçim listesiyle.
- **Yazı tipi:** Türkçe, Yunan harfleri, µ, alt/üst simge ve yaygın bilimsel simgeleri kapsayan, açık lisanslı (OFL) tam bir yazı tipi programa gömülür (örneğin Noto Sans ya da tam Liberation Sans). Sistem yazı tipine güvenilmez.
- Her kitapçık: kapak, ardından numaralı sorular (kökteki resim ve tablo gömülü), şıklar. Bir soru sayfa ya da sütun sonunda bölünmez.
- Sonda her kitapçığın cevap anahtarı tablosu; ayrı dosya olarak da alınabilir.
- Kapak: Tıp'taki resmî beyaz kapağa benzer varsayılan düzen (T.C. / üniversite / fakülte satırları, ders adı, sınav adı, tarih, süre, kitapçık türü, öğrenci ad-no alanı, numaralı yönergeler; yönergelerdeki şık sayısı sınavın şık sayısından gelir). Alanlar düzenlenebilir ve ayarlarda saklanır.

### 7.7 Word aktarma ve EMF resimleri

- .docx, mammoth ile HTML'e çevrilir, taşınan ayrıştırıcıdan geçer.
- PNG/JPG resimler doğrudan gömülür.
- EMF/WMF resimler (Word'ün eski vektör biçimi) Rust tarafında Windows GDI ile PNG'ye çevrilir (Plan 1'de doğrulandı, Plan 2a'da gerçek uygulamada uçtan uca denendi). Çevrilemezse soru "görsel kayıp" engeliyle işaretlenir ve dosya için "resmi PNG olarak kaydedin" uyarısı çıkar; aktarmanın geri kalanı çalışır.
- Eski .doc (Word 97-2003) dosyaları da okunur: MediCalender ayrıştırıcısıyla taşındı, yalnız metin (resim ve tablo gelmez). Resimli eski belgeler için "Word'de .docx olarak kaydedin" önerilir.
- Şıklardaki kalın/italik biçim aktarmada korunmaz (ayrıştırıcı şıkları düz metin tutar); alt ve üst simge korunur. Kökteki biçim tam korunur.
- **Word havuzu (kullanıcı isteği, 01.12.2026):** aktarma ekranına birden çok .docx aynı anda bırakılabilir (sürükle-bırak ya da çoklu dosya seçimi). Her dosya ayrı ayrı otomatik ayrıştırılır; önizleme dosya bazında gruplanır, her sorunun hangi dosyadan geldiği görünür. Bir dosya okunamazsa diğerleri etkilenmez, o dosya için hata gösterilir. Onaylanan sorular seçili ders (ve isteğe bağlı konu) altında havuza eklenir; Word dosyasının kendisi saklanmaz.
- **Doğru cevap:** belgede cevap anahtarı algılanırsa (MediCalender ayrıştırıcısının desteklediği biçimler) o kullanılır; algılanmazsa doğru cevap varsayılan A olur ve soru önizlemede "anahtar bulunamadı, varsayılan A" uyarısıyla işaretlenir. Hoca önizlemede değiştirebilir.
- Soru *üretimi* (ders notundan yeni soru yazma) kapsam dışıdır: yapay zekâ ve ağ erişimi gerektirir, ağsız çalışma anti-hedefiyle çelişir. Aktarma yalnız belgede zaten yazılı soruları çıkarır.

### 7.8 Yedekleme

Havuz ve kayıtlı sınavlar tek bir yedek dosyasına (`.hizlitest`, içinde SQLite kopyası) aktarılır ve başka bilgisayarda geri yüklenebilir. Program açılışta son yedeğin üzerinden belirli bir süre geçtiyse hatırlatır.

### 7.9 Kurulum ve dağıtım

- İki dağıtım biçimi birlikte üretilir:
  - Tauri NSIS kurulum dosyası, kullanıcı başına kurulum (yönetici yetkisi istemez).
  - Taşınabilir sürüm (zip): klasörden ya da USB bellekten çalışır. Kurumsal yönetimli bilgisayarlarda kullanıcı klasöründen program çalıştırma engelliyse yedek yol budur. Veri yine `%APPDATA%\HIZLITEST`'te; istenirse ayarlardan başka bir klasör seçilebilir.
- v1'de kod imzası yok: Windows SmartScreen "tanınmayan yayımcı" uyarısı verir; kurulum yönergesinde anlatılır. İmza sonraki sürüm.
- Ağ erişimi yok: içerik güvenlik politikası dış kaynakları engeller, Tauri izinleri dosya ve veritabanıyla sınırlıdır.

### 7.10 Test

- TypeScript: Vitest. Ayrıştırıcı, karıştırma ve PDF kurgusu için birim testleri; MediCalender'daki ilgili testler sentetik girdilerle taşınır.
- Karıştırma için değişmezler: her kitapçık bir permütasyondur, cevap anahtarı doğru şıkkı gösterir, `siklari_karistirma` işaretli sorularda şıklar yerinde kalır, iki üretim farklı sonuç verir.
- Rust: `cargo test` ile veritabanı komutları, yedek/geri yükleme, EMF çevirme (sentetik EMF dosyasıyla).
- Word aktarma: sentetik .docx dosyaları test sırasında üretilir ya da elle hazırlanmış sentetik dosyalar depoya konur.

## 8. Benim kararlarım (kullanıcının gözden geçirmesi için)

1. Varsayılan şık sayısı 5, soru başına 4 de seçilebilir.
2. Varsayılan 4 kitapçık (A-D), 1-5 arası ayarlanabilir.
3. A kitapçığı da karıştırılır; "orijinal sıra" kitapçığı yok. Kaynak soru eşlemesi saklandığı için hoca kendi sırasını yine görebilir.
4. Soru başına "şıkları karıştırma" bayrağı.
5. Arayüz React + Vite + TypeScript + Tailwind; MediCalender ile aynı aile.
6. Veritabanına yalnız Rust dokunur (rusqlite); ekran SQL yazmaz.
7. Resimler veritabanında blob olarak tutulur; yedek tek dosya olur.
8. Havuz yedeği v1'de var (kayıp anti-hedef olduğu için).
9. Kod imzası ve otomatik güncelleme v1'de yok.
10. Kod MediCalender'dan kopyalanır, ortak paket kurulmaz.
11. Sınav kaydı değişmez: soru içeriği sınava kopyalanır; havuzda düzeltme ya da silme eski sınavı bozmaz.
12. Biçim (kalın, altı çizili, italik, alt/üst simge, Yunan harfleri) kökte ve şıklarda korunur; PDF HTML/CSS'ten WebView2 ile üretilir, tam karakter kümeli yazı tipi gömülür.
13. Bir sınavda tek şık sayısı: 4 ve 5 şıklı sorular aynı sınavda karışmaz.
14. Rastgele doldurmada son 2 sınavda kullanılan sorular varsayılan olarak hariç tutulur.
15. Kurulum dosyasının yanında taşınabilir sürüm de üretilir.
16. Soru grubu kitapçıkta tek blok olarak yer değiştirir, iç sırası sabit; rastgele doldurmada bütün olarak alınır ya da hiç alınmaz; ortak metindeki soru numaraları her kitapçıkta yeniden yazılır.

## 9. Uygulayıcıya bırakılanlar

- Zengin metin kutusu için TipTap mı, daha hafif bir çözüm mü.
- Ekran düzeni ve görsel dil ayrıntıları.
- SQLite şema göçlerinin aracı.
- Yedek hatırlatma süresi.
- Kapak düzeninin piksel ayrıntıları.

## 10. Açık konular

1. **YandexDisk eşitlemesi:** depo eşitlenen klasörde. Önerilen hafifletme: `node_modules` ve `src-tauri/target` klasörlerini YandexDisk'in eşitleme dışı listesine almak.
2. **Derleme araçları:** Rust (rustup) ve Visual Studio C++ Build Tools kurulmalı. Sistem kurulumu olduğu için kullanıcının onayıyla yapılır.
