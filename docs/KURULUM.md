# HIZLITEST kurulum ve kullanım notları

HIZLITEST, kendi dersiniz için çoktan seçmeli sınav hazırlamanızı sağlar: soruları yazar ya da Word dosyalarından aktarırsınız, havuzda biriktirirsiniz, soru ve şık sırası karıştırılmış A-E kitapçıklarını (PDF ve Word) ve TXT cevap anahtarlarını tek bir ZIP paketinde alırsınız. İnternet ve hesap gerekmez; bütün veriler kendi bilgisayarınızda kalır.

## v0.2.0 yenilikleri

- **Tek ZIP sınav paketi:** Kitapçıklar (`PDF/` ve Word `.docx` olarak `Word/` klasöründe) ve `Cevap Anahtarı/` klasöründeki TXT cevap anahtarları (normal, sadece harfler ve kitapçık başına sadece harfler) tek seferde ZIP olarak kaydedilir.
- **Geliştirilmiş Word soru ayrıştırıcı:** Belge sonu sıra cevap anahtarı (`aabca`, `a-c-b-d`), boşluk doldurma ve numarasız sorular, çift ayraçlı etiketler (`1.)`, `A-)`) ile eğik çizgili/en-tireli etiketler (`1/`, `a/`, `–`) algılanır.
- **Yenilenen arayüz:** Word aktarma ekranında üstte dosya simgeleri şeridi ve yenilenen ekran düzeni.
- **Havuzda Toplu sil:** Üst araç çubuğundaki **Toplu sil** düğmesiyle soruları tek tek veya tümünü seçip tek onayla silebilirsiniz; kayıtlı sınavlar etkilenmez.

## İki seçenek

**1. Kurulum dosyası** (`HIZLITEST_<sürüm>_x64-setup.exe`)

- Dosyayı çift tıklayın. Yönetici izni istemez; program yalnız sizin kullanıcı hesabınıza kurulur.
- Başlat menüsünde "HIZLITEST" olarak görünür.
- Verileriniz `%APPDATA%\HIZLITEST` klasöründe durur.
- Kaldırmak için: Ayarlar > Uygulamalar > HIZLITEST > Kaldır. Verileriniz silinmez; tamamen silmek isterseniz yukarıdaki klasörü elle silin.

**2. Taşınabilir sürüm** (`HIZLITEST-tasinabilir-<sürüm>.zip`)

- Kurulum gerektirmez. Zip'i bir klasöre ya da USB belleğe açın, `HIZLITEST.exe` dosyasını çalıştırın.
- **Önce zip'i açın (sağ tık > Tümünü ayıkla).** Programı zip'in içinden çift tıklayarak çalıştırırsanız `tasinabilir.txt` yanında olmaz ve verileriniz bu bilgisayarın `%APPDATA%\HIZLITEST` klasörüne yazılır.
- Yanındaki `tasinabilir.txt` dosyası sayesinde verileriniz aynı klasördeki `HIZLITEST-veri` klasöründe durur; klasörü taşıdığınızda verileriniz de taşınır.
- Verilerinizin hangi klasörde durduğunu **Ayarlar > Yedekleme** bölümünde görebilirsiniz.
- Kurumsal bilgisayarda kurulan programlar engelleniyorsa bu sürümü kullanın.

## "Windows bilgisayarınızı korudu" uyarısı

Program henüz dijital olarak imzalanmadığı için Windows ilk açılışta bu uyarıyı verebilir:

1. Uyarı penceresinde **Ek bilgi**'ye tıklayın.
2. **Yine de çalıştır** düğmesine basın.

Bu uyarı bir kez çıkar. Dosyayı yalnız size iletilen güvenilir kaynaktan aldıysanız çalıştırın.

## Yedekleme

Sorularınız yalnız sizin bilgisayarınızda durduğu için düzenli yedek almanız önemlidir.

- **Ayarlar > Yedekle**: havuz ve kayıtlı sınavlar tek bir `.hizlitest` dosyasına kaydedilir. Bu dosyayı USB belleğe ya da güvendiğiniz başka bir yere koyun.
- **Ayarlar > Yedekten geri yükle**: yeni bilgisayarda yedek dosyasını seçin. Program önce yedeğin içeriğini (ders, soru, sınav sayısı) gösterir. Onaylarsanız mevcut verileriniz değiştirilir; değiştirmeden önce mevcut verilerin otomatik bir yedeği `otomatik-yedekler` klasörüne alınır.
- Son yedeğinizin üzerinden 14 gün geçtiyse program açılışta size hatırlatır.

## Word'den soru aktarma

- **Soru Havuzu > Word'den aktar**: bir ya da birden çok `.docx`, `.doc` ya da `.txt` dosyasını bırakın ya da seçin; soruları yapıştırmak da mümkündür.
- Belgede cevap anahtarı varsa doğru şıklar ondan alınır; yoksa doğru cevap A olarak işaretlenir ve sarı uyarıyla gösterilir. Kaydetmeden önce kontrol edin.
- "Yukarıdakilerin hepsi", "A ve C" gibi şıkları olan sorularda şıklar kitapçıkta karıştırılmaz.
- Eski `.doc` dosyalarından yalnız metin gelir; resimli eski belgeleri Word'de `.docx` olarak kaydedip aktarın.
