# Ortak geliştirme defteri

Claude Code, Codex ve Antigravity (agy) bu depoda birlikte çalışır. Kurallar: `AGENTS.md`.
Her iş için bir satır açılır; bitince sonuç yazılır. En yeni iş en üstte.

## 2026-12-02: Açık kaynak lisansı (MIT) ve SignPath Foundation kod imzalama hazırlığı (dal imzalama/signpath-hazirlik)
- Yapan: Antigravity (agy).
- Kapsam:
  - MIT lisansı eklendi (`LICENSE`, `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`).
  - SignPath Foundation zorunlu politika ve dokümantasyon dosyaları eklendi (`CODE_SIGNING_POLICY.md`, `SECURITY.md`, `.signpath/artifact-configuration.xml`, `docs/SIGNPATH-BASVURU.md`), `README.md` Türkçe + İngilizce özet ve SignPath atfıyla güncellendi.
  - Microsoft Store için MSIX bildirim şablonu (`msix/AppxManifest.xml`), paketleme betiği (`scripts/msix-paket.ps1`) ve yayınlama kılavuzu (`docs/MICROSOFT-STORE.md`) eklendi.
  - `.github/workflows/surum.yml` iki aşamalı paketleme + SignPath imzalama ve isteğe bağlı MSIX üretimi ile güncellendi.
  - Varsayılan Tauri uygulama simgeleri yerine HIZLITEST yeşil onay simgesi (`src-tauri/icons/hizlitest-ikon.svg` üzerinden tüm PNG/ICO/Store boyutları) üretildi.
  - Sözleşme testleri eklendi (`src/surum-akisi.test.ts`, `src/paket-betigi.test.ts`).
- Test sonuçları: Vitest 37 dosya / 374 test yeşil (`npx tsc --noEmit` ve `npm run build` hatasız), Cargo 59 test yeşil, `MakeAppx` ile yerel `.msix` üretimi doğrulandı.
- Durum: tamamlandı (kullanıcı onayıyla `main` dalına birleştirilip GitHub'a gönderildi; depo görünürlüğü ve SignPath/Store adımları kullanıcıya aktarıldı).

## 2026-12-02: v0.2.0 sürüm hazırlığı ve main birleştirme (kullanıcı onayıyla)
- Yapan: Antigravity (agy).
- Kapsam:
  - Sürüm numarası `0.2.0` olarak güncellendi (`package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/tauri.conf.json`), `docs/KURULUM.md` sürüm notlarıyla güncellendi.
  - Kullanıcı onayıyla `iyilestirme/aktarim-ve-arayuz` dalı `main` ile birleştirilip `v0.2.0` etiketiyle yayınlandı (`https://github.com/zduzgun/HIZLITEST/releases/tag/v0.2.0`).
- Durum: tamamlandı (`main` dalında `3efb6ff`, `v0.2.0` etiketiyle yayınlandı).

## 2026-12-02: Havuzda Toplu sil ve eğik çizgi (1/, a/) ayrıştırıcı desteği (dal iyilestirme/aktarim-ve-arayuz)
- Yapan: Antigravity (agy).
- Kapsam:
  - Ayrıştırıcıya `1/`, `1 /`, `Soru 1/`, `a/`..`e/`, `A/`..`E/` ve Word en-tire (`–`) desteği eklendi; `1/2` kesri, `2 / 4` sayfa numarası, `1/ml` birimi ve `A/B`, `c/s` oranları korundu (TDD). Commit `8e23ef5`.
  - Rust katmanına tek işlemde çalışan `soru_toplu_sil` komutu (ve boş kalan grup temizliği; kayıtlı sınavları bozmadan) eklendi; Havuz üst araç çubuğuna `Toplu sil` düğmesi, `TopluSilPaneli` (Tümünü seç / Seçimi kaldır, onaylı silme) ve kart seçim kutuları eklendi (TDD). Commit `b0ca0a2`.
- Test sonuçları: Vitest 36 dosya / 368 test yeşil (`npx tsc --noEmit` ve `npm run build` hatasız), Cargo 59 test yeşil.
- Durum: tamamlandı (`iyilestirme/aktarim-ve-arayuz` dalında, birleştirilmedi).

## 2026-12-02: Tek ZIP sınav paketi ve çift ayraçlı etiket desteği (dal iyilestirme/aktarim-ve-arayuz)
- Yapan: Antigravity (agy).
- Kapsam:
  - Ayrıştırıcıya `1.)`, `1-)`, `A.)`, `A-)` çift ayraç desteği eklendi (TDD). Commit `743eb8e`.
  - Rust tarafına `html_pdf_baytlari` ve `dosya_yaz` komutları (`src-tauri/src/pdf.rs`, `komutlar.rs`, `lib.rs`) ile `depo.ts` istemci işlevleri eklendi. Commit `6c35ccb`.
  - Saf TypeScript Word kitapçık üreteci (`src/lib/kitapcik-docx.ts`), TXT cevap anahtarı üreteçleri (`src/lib/cevap-anahtari-txt.ts`) ve tek kaydet penceresiyle çalışan ZIP paketi (`src/lib/evrak.ts`, `SinavHazirla`, `Sinavlarim`) eklendi (cevap anahtarı PDF'i yok; `PDF/`, `Word/` ve `Cevap Anahtarı/` klasörlerinde normal + sadece harfler + kitapçık başına sadece harfler TXT). Commit `9517c9b`.
- Test sonuçları: Vitest 36 dosya / 362 test yeşil (`npx tsc --noEmit` ve `npm run build` hatasız), Cargo 58 test yeşil.
- Durum: tamamlandı (`iyilestirme/aktarim-ve-arayuz` dalında, birleştirilmedi).

## 2026-12-02: Ayrıştırıcı iyileştirmeleri ve arayüz yenilemesi (dal iyilestirme/aktarim-ve-arayuz)
- Yapan: Antigravity (agy).
- Kapsam:
  - Belge sonundaki bitişik/ayraçlı sıra cevap anahtarı (`aabca`, `A C D`, `a-c-b-d`), boşluk doldurma / soru işaretsiz kök + 5 etiketsiz şık, iç içe `<ul>`/`<ol>` şık listeli soru adayları ve numarasız soruların tanınması (TDD). Commit `69c6468`.
  - Yerel gömülü `Noto Sans` yazı tipi, satır içi SVG simge seti, üstte dosya simgeleri şeridi (`DosyaSeridi.tsx`: odaklanma, durum özeti ve kaldırma) ve tüm ekranların arayüz yenilemesi. Commit `ce15b1b`.
- Test sonuçları: Vitest 33 dosya / 352 test yeşil (`npx tsc --noEmit` ve `npm run build` hatasız), Cargo 56 test yeşil.
- Durum: tamamlandı (`iyilestirme/aktarim-ve-arayuz` dalında, birleştirilmedi).

## 2026-12-01: Refaktör turu 2 (dal `refaktor-2`)
- Yöneten: Claude Code. Tur 1 main'e birleşti (`1f4ee98`, kullanıcı onayıyla). Bu tur, tur 1'den kalan üç işi kapatır.
- Claude: çok dosyalı grup aktarımının ekran testi (Codex bulgusu 4). Commit `50842e2`. Bölmeden önce mevcut davranışı kilitler.

### Görev: agy AktarmaPaneli önizleme bölmesi (agy önerisi 2'nin ikinci yarısı)
Davranış ve görünüm değişmeyecek. `src/ekranlar/AktarmaPaneli.test.tsx` içindeki bütün testler değiştirilmeden geçmeli. Testleri Claude koşar.
1. Kaynak bölümünü (bir dosyanın başlığı, uyarıları, grup kutusu ve soru listesi) `src/ekranlar/aktarma/KaynakBolumu.tsx` bileşenine ayır.
2. Önizlemedeki tek soru kartını (aktar kutusu, doğru şık seçimi, şık sabitliği, engeller) `src/ekranlar/aktarma/OnizlemeSoruKarti.tsx` bileşenine ayır.
3. Dosya bırakma ve yapıştırma alanını `src/ekranlar/aktarma/BirakmaAlani.tsx` bileşenine ayır.
Kurallar:
- `aria-label`, `name`, `role` ve görünen metinler birebir aynı kalsın; radyo grubu adları değişmesin.
- Durum (`kaynaklar`, `gorulen`, kayıt) `AktarmaPaneli.tsx`'te kalsın; alt bileşenler değerleri ve geri çağrıları prop olarak alsın.
- Yalnız `src/ekranlar/AktarmaPaneli.tsx` ve `src/ekranlar/aktarma/` altındaki yeni dosyalara yaz. Test dosyalarına dokunma.
- Kabuk komutu çalıştırma, commit yapma, em dash kullanma.
- Son mesajda dosya dosya ne yaptığını yaz.

### Görev: Codex sınav girdisi üreteci (Codex bulgusu 3)
1. `sinavGirdisiHazirla` isteğe bağlı bir kitapçık üreteci fabrikası (`UretecFabrikasi`, `src/lib/kitapcik.ts`) alsın ve bunu `kitapciklariDerle`'ye geçirsin. Verilmezse bugünkü güvenli rastgele üreteç kullanılsın; `SinavHazirla.tsx` çağrısı değişmesin.
2. `src/lib/sinav-girdisi.test.ts`'e deterministik test ekle: `mulberry32` (`src/lib/rastgele.ts`) tabanlı sabit bir fabrikayla aynı form iki kez hazırlansın, kitapçıklar birebir aynı çıksın. Farklı tohumla en az bir kitapçığın soru sırası değişsin.
Kurallar:
- Yalnız `src/lib/sinav-girdisi.ts` ve `src/lib/sinav-girdisi.test.ts` dosyalarına dokun. agy aynı anda `src/ekranlar/` altında çalışıyor.
- Bu çalışma ağacında doğrudan düzenle; klon açma, commit yapma.
- `npx vitest run src/lib/sinav-girdisi.test.ts` ile doğrula. Son mesajda yapılanı ve test sonucunu yaz; not kasasına yazmaya çalışma.

### Sonuçlar
- Codex: üreteç parametresi ve deterministik test. Commit `b7143f7`. Bu kez doğrudan çalışma ağacında düzenledi.
- agy: önizleme üç alt bileşene ayrıldı (`src/ekranlar/aktarma/`); AktarmaPaneli 238 satırdan 157'ye indi. Commit `fb1becc`, Vitest 342 yeşil.

### Görev: tur 2 çapraz inceleme (salt okuma)
İnceleme ölçütleri ve bulgu biçimi tur 1'deki "Görev: çapraz inceleme" bölümündeki gibidir.
- **Codex**, agy'nin `fb1becc` commit'ini `git show` ile inceler.
- **agy**, Codex'in `b7143f7` commit'ini inceler. Fark, Claude'un verdiği diff dosyasındadır.

### Tur 2 inceleme sonuçları
- agy, `b7143f7` için: bulgu yok.
- Codex, `fb1becc` için: davranış, metin ve erişilebilirlik farkı yok. İki küçük test boşluğu vardı, ikisi de Claude tarafından eklendi:
  - sürükle-bırak ile çoklu dosya okuma;
  - iki dosyada aynı numaralı sorunun doğru şıkkının birbirinden bağımsız olması.
- Tur 1'den kalan işlerin hepsi kapandı.

## 2026-12-01: Refaktör turu 1 (dal `refaktor-ortak`)
- Yöneten: Claude Code. Amaç: davranışı değiştirmeden kodu okunur ve bakımı kolay hale getirmek.
- Adım 1: Codex ve agy kodu bağımsız inceleyip refaktör önerir (salt okuma). Öneriler aşağıya eklenir.
- Adım 2: Ortak liste seçilir, uygulanır, testler her adımda yeşil.
- Adım 3: Değişiklik Codex ve agy'ye incelettirilir.

### Görev: refaktör önerisi (Adım 1, salt okuma)
- `AGENTS.md`'yi oku, sonra `src/` ve `src-tauri/src/` kodunu incele.
- Davranışı değiştirmeyen ve en çok değer katacak en fazla 6 refaktör öner. Her öneride şunlar olsun:
  - başlık ve `dosya:satır`;
  - somut sorun;
  - önerilen değişiklik;
  - risk;
  - bunu güvenceye alan mevcut testler, ya da önce yazılması gereken test;
  - boyut (S/M/L).
- Öncelik okunabilirlik ve bakımdır: büyük bileşenleri bölmek, tekrarı kaldırmak, sorumlulukları ayırmak.
- `src/lib/aktarim/` MediCalender'dan taşındı. Orası için yalnız gerçek tekrar ya da ölü kod varsa öneri yap.
- Yeni özellik, davranış değişikliği ya da yeni bağımlılık önerme.
- Hiçbir dosyayı değiştirme. Derleme gerekmez, okumak yeterli.
- Cevap Türkçe olsun, em dash kullanma, en fazla 600 kelime yaz.

### Öneriler

**Codex** (salt okuma, `c85aac4` üzerinde):
1. SinavHazirla'da sınav girdisini hazırlayan saf işlev ile kayıt ve PDF akışını yöneten bir kanca ayrılsın (M). Risk: PDF hatasından sonraki tekrar ikinci bir kayıt açabilir. `SinavHazirla.test.tsx` bunu kapsıyor.
2. AktarmaPaneli'nde kayıt planı ve grup tanımları tek bir saf işlevle üretilsin (M). Önce iki dosyada aynı aralık varken birinde tek soru seçili kalma testi yazılsın.
3. Havuz'daki gruplama akışı bir kancaya, ortak metin formu küçük bir bileşene taşınsın (M). Önce ters sırada işaretleme testi yazılsın; grup sırası listedeki sıradır.
4. Rust'ta gruplu ve grupsuz toplu kayıt aynı işlem yolunda birleşsin (S); grupsuz kayıt, boş grup listesiyle gruplu metodu çağırsın.
5. `sinav_getir` içindeki soru ve kitapçık okumaları ayrı işlevlere bölünsün (M). Önce `ders_ad` alanı boş, çok kitapçıklı eski kayıt testi yazılsın.
6. `pdf.ts` içindeki doğrudan `invoke` çağrısı `depo.ts` istemcisine taşınsın (S); hata dönüşümü tekrar etmesin.

**Claude** (bağımsız):
- Hata metni dönüşümü (`e instanceof Error ? e.message : String(e)`) 6 dosyada 13 kez tekrarlanıyor; ortak `hataMetni` yardımcısına alınsın (S).
- "Son sınavda kullanıldı / N sınav önce kullanıldı" etiketi Havuz'da ve SinavHazirla'da ayrı ayrı yazılmış; tek yardımcıya alınsın (S).
- Havuz'daki ders ve konu yönetimi (ekleme, ad değiştirme) ayrı bir bileşene, soru kartı ayrı bir bileşene alınsın (M).
- `lib.rs` içindeki açılış kodu (kurulum, uyarı kutusu) `baslatma.rs` modülüne taşınsın (S).
- 564 satırlık `depo/testler.rs` konulara göre bölünsün (M).

**agy** (salt okuma, ikinci turda; Codex ve Claude önerilerini tekrar etmeden):
1. `YedekBolumu` Ayarlar'dan `src/ekranlar/YedekBolumu.tsx`'e ayrılsın (M). Test taklitleri tamamlansın ki `Promise.resolve().then(() => veriKlasoruYolu())` dolambacı kalksın. Önce yedekleme iptali, özet hatası ve vazgeçme testleri.
2. AktarmaPaneli önizlemesi alt bileşenlere bölünsün (M). Grup başlığı, çizim sırasında `gosterilenAralik` kümesini değiştirerek değil, saf bir hesapla belirlensin. Önce aynı dosyada iki ayrı grup aralığının başlığı için test yazılsın.
3. Tekrarlar kaldırılsın (S): `bosMu` ve `duzMetin` `guvenli-html.ts`'e taşınsın (Havuz şu an `bosMu`'yu SoruDuzenle ekranından alıyor). `karistir` ve `mulberry32` hem `kitapcik.ts`'te hem `rastgele-doldur.ts`'te (ve testte) yazılmış; tek bir ortak yerden paylaşılsın.
4. `aktarim/` içindeki kullanılmayan kod temizlensin (S):
   - hiçbir yerde kullanılmayanlar: `validateOptikFile`, `validateImageFile`, `imageDataUriToValidatedFile`;
   - uygulamada kullanılmayanlar: `koktenSiklariAyir`, `onizSoruyuDuzenle`;
   - dosya doğrulaması `upload-security.ts` ile `docDosyasiniCoz` arasında tekrarlanıyor;
   - `escapeHtml` ile `kacisla` aynı işi yapıyor.
   Önce `.doc` uzantılı ZIP kabul testi ve `a.exe.doc` ret testi yazılsın.
5. Rust'ta `komutlar.rs` için bir `ile_mut` yardımcısı eklensin; `geri_yukle` kilit hata metnini tekrarlıyor. Ayar okuma/yazma sorguları `ayar.rs`'te tek yerde toplanıp `yedek.rs` tarafından kullanılsın (S).
- Ek görüşler:
  - SinavHazirla'daki `ilkYukleme` durumu `useRef` olsun, `eslint-disable` kalksın.
  - `deneme_modu` da `baslatma.rs`'e gitsin. Codex bunu yaptı.

### İkinci tur iş bölümü
- agy: AktarmaPaneli kayıt planı ve grup başlığı hesabı saf işlevlere (görev aşağıda).
- Codex: agy önerisi 5 (Rust `ile_mut` ve ayar yardımcıları), görev aşağıda. Sonra agy önerisi 4 (aktarım ölü kodu), ayrı tur.
- Claude: agy önerisi 1 (YedekBolumu), agy önerisi 3 (ortak yardımcılar), SinavHazirla `useRef`.
- Sonra çapraz inceleme: Codex TypeScript değişikliklerini, agy Rust değişikliklerini inceler.

### Yapılanlar
- Claude: ortak `hataMetni` ve `kullanimEtiketi` yardımcıları (`src/lib/metinler.ts`), 13 tekrar kalktı. Commit `92fdeee`, Vitest 315 yeşil.
- Claude: Havuz bölündü (`src/ekranlar/havuz/`: grup kipi kancası, grup paneli, soru kartı, ad değiştirme formu, ders çubuğu); grup sırası karakterizasyon testi eklendi. Commit `a0f76e2`.
- Claude: PDF yazdırma komutu `depo.ts` istemcisine taşındı. Commit `7e9f5bc`.
- Claude: sınav girdisi `src/lib/sinav-girdisi.ts` saf işlevinde (testli); SinavHazirla'nın iki formu `src/ekranlar/sinav/` altında. Commit `e78c677`, Vitest 320 yeşil.
- Codex: Rust görevinin dört maddesi:
  - grupsuz toplu kayıt gruplu yolu kullanıyor;
  - `sinav_getir` iki okuma işlevine bölündü ve eski kayıt testi eklendi;
  - açılış kodu `baslatma.rs`'e taşındı (`lib.rs` 142 satırdan 46'ya indi);
  - testler `depo/testler/` altında dört dosyaya ayrıldı.
  Claude doğruladı: cargo 55 yeşil, uyarı yok. Not: test adlarının yolu değişmesin diye konu dosyaları `include!` ile bağlandı.
- Claude: `bosMu`/`duzMetin` → `src/lib/html-metin.ts`, `mulberry32`/`karistir` → `src/lib/rastgele.ts` (agy önerisi 3). Agy bunları `guvenli-html.ts`'e koymayı önermişti; saf metin işlevleri DOMPurify'a bağımlı olmasın diye ayrı dosya seçildi. SinavHazirla `ilkYukleme` artık `useRef`. Commit `f3a8d4f`.
- Claude: YedekBolumu ayrı dosyada, test taklitleri tamamlandı (agy önerisi 1). Commit `ceb81f5`.
- Codex: `ile_mut` ve ayar okuma/yazma yardımcıları (agy önerisi 5). Commit `bfe8349`, cargo 55 yeşil.
- Codex: aktarımda kullanılmayan kod kaldırıldı; Word doğrulaması ve HTML kaçışı tek yerde (agy önerisi 4). Commit `8363707`.
- agy: `kayitPlaniKur` ve `grupBasligiGosterilir` saf işlevleri, 7 test (Codex önerisi 2). Commit `6342fb0`, Vitest 334 yeşil.
- Kalan: AktarmaPaneli önizlemesinin alt bileşenlere bölünmesi (agy önerisi 2'nin ikinci yarısı).

### Görev: çapraz inceleme (salt okuma)
Bakılacak noktalar:
- refaktörün davranışı değiştirip değiştirmediği;
- test kapsamındaki boşluklar;
- hatalar;
- arayüz metinlerinde değişiklik;
- em dash;
- kapsam dışı değişiklik.
Her bulgu şu bilgilerle yazılsın: `dosya:satır`, somut senaryo, önem (kritik / önemli / küçük), önerilen düzeltme. Türkçe, en fazla 500 kelime. Bulgu yoksa "bulgu yok" yazılsın.
- **Codex** Claude ve agy'nin işlerini inceler: `92fdeee a0f76e2 7e9f5bc e78c677 f3a8d4f ceb81f5 6342fb0` (`git show` ile).
- **agy** Codex'in işlerini inceler: `6d7bf89 bfe8349 8363707`. Fark, Claude'un verdiği diff dosyasındadır.

### Çapraz inceleme sonuçları
**Codex** (Claude ve agy'nin işleri üzerine):
1. Önemli, `f3a8d4f`: `useRef` değişikliğiyle, üst üste iki ayar okumasında eski yanıt işareti kapatıyordu. Yeni varsayılan süre forma girmiyordu (eski kodda son yanıt kazanıyordu). **Düzeltildi:** etkiye iptal bayrağı eklendi, yalnız güncel isteğin yanıtı uygulanıyor. Regresyon testi önce kırmızıydı (beklenen 90, gelen 60).
2. Önemli, önceden de vardı: A yedeğinin onayı açıkken bozuk bir B seçilirse "Geri yükle" yine A'yı yüklüyordu. **Düzeltildi:** yeni seçimde önceki onay temizleniyor. Test önce kırmızıydı.
3. Küçük, ertelendi: `sinavGirdisiHazirla`, kitapçık üretecini parametre almadığı için deterministik sınanamıyor.
4. Küçük, ertelendi: çok dosyalı grup aktarımının ekran testi yok (saf işlev testi var).

**agy** (Codex'in işleri üzerine): davranış değişikliği, hata, metin farkı, em dash ya da kapsam dışı değişiklik yok. İki küçük test boşluğu var:
1. `sinav_sorularini_oku` grup sütunlarını konuma göre okuyor, ama hiçbir Rust testi gruplu sorulu bir sınavı kaydedip geri okumuyor.
2. `wordDosyasiniDogrula` içinde 10 MB sınırı ve uyumsuz MIME türü (`.doc`/`.docx` ayrı ayrı) sınanmıyor.

### Görev: Codex test ekleme (agy inceleme bulguları)
Yalnız test eklenecek; üretim kodu değişmeyecek. Bir test kırmızı çıkarsa kodu düzeltme, son mesajda bildir.
1. `src-tauri/src/depo/testler/sinav.rs`: gruplu sorular içeren bir sınav kaydedilsin ve geri okunsun. `grup_anahtari`, `grup_sira` ve `grup_ortak_html` alanları dolu ve birbirinden farklı değerlerde olsun ki sütun sırası karışırsa test yakalasın. Doğrulama: `cargo test --manifest-path src-tauri/Cargo.toml`.
2. `src/lib/aktarim/dosya-oku.test.ts` (ya da `upload-security` için yeni bir test dosyası):
   - 10 MB üstü `.doc` ve `.docx` reddedilsin, her biri kendi hata metniyle;
   - `application/msword` türündeki `.docx` reddedilsin;
   - `application/msword` türündeki `.doc` kabul edilsin.
   Doğrulama: `npx vitest run src/lib`.
Kurallar: commit yapma, em dash kullanma. Son mesajda eklenen testleri ve sonuçları yaz; not kasasına yazmaya çalışma.

**Sonuç:** Codex iki testi yazdı ama çalışma kopyasının git dizinini salt okunur sanıp depoyu `%TEMP%`'e klonladı ve bir yama bıraktı. Claude yamayı uyguladı (commit `fe7cb35`): cargo 56, Vitest 340 yeşil. Geçici klon silindi. `AGENTS.md`'ye "doğrudan bu çalışma ağacında düzenle, klon açma" kuralı eklendi.

## Turun özeti
- Yeni ortak yardımcılar: `metinler.ts`, `html-metin.ts`, `rastgele.ts`, `sinav-girdisi.ts`, `aktarim/kayit-plani.ts`, `baslatma.rs`.
- Bölünen dosyalar: `src/ekranlar/havuz/`, `src/ekranlar/sinav/`, `YedekBolumu.tsx`, `depo/testler/`.
- Satır sayıları: Havuz 303 → 237, Ayarlar 164 → 74, `lib.rs` 142 → 46.
- İnceleme bulgularından iki gerçek hata düzeltildi (biri önceden de vardı).
- Testler: Vitest 309 → 340, cargo 54 → 56.
- Ertelenenler:
  - AktarmaPaneli önizlemesinin alt bileşenlere bölünmesi;
  - `sinavGirdisiHazirla`'nın üreteci parametre alması;
  - çok dosyalı grup aktarımının ekran testi.

### Görev: agy aktarma planı refaktörü (Adım 2)
Bugün `src/ekranlar/AktarmaPaneli.tsx` içinde kayıt planı `useMemo` içinde kuruluyor (satır 102 civarı), grup indeksleri ise `kaydet` içinde ayrıca hesaplanıyor. Bu ikisi tek bir saf işlevde birleşsin. Davranış değişmeyecek.
1. Önce `src/lib/aktarim/kayit-plani.test.ts` yazılsın. İşlev: `kayitPlaniKur(kaynaklar)`. Her kaynağın biçimi: `{ sorular: OnizSoru[]; secili: boolean[]; grupSakla: Record<string, boolean> }`. Dönüş: `{ satirlar: { soru: OnizSoru; grupsuz: boolean }[]; gruplar: GrupTanimi[] }`. `GrupTanimi` `src/lib/depo.ts` içinde tanımlı. Testler şunları kapsasın:
   - aktarılamaz (eksik) sorular ve seçilmemiş sorular atlanır;
   - aynı ortak metin aralığından en az iki soru seçiliyse grup olur, tek soru seçiliyse grupsuz kaydedilir;
   - `grupSakla[aralik] === false` ise sorular grupsuz kaydedilir;
   - iki ayrı dosyada aynı aralık (ör. "1-2") varken gruplar birleşmez. Birinde tek soru seçili kalırsa o soru grupsuz olur, diğer dosyanınki grup olur;
   - grup `indeksler` değerleri `satirlar` dizisindeki konumları gösterir, elenen sorular indeksleri kaydırmaz.
2. Sonra `src/lib/aktarim/kayit-plani.ts` yazılsın ve `AktarmaPaneli.tsx` bunu kullansın. Kayıt çağrısı `sorulariTopluKaydet(satirlar.map(... onizdenSoruGirdisi(soru, dersId, konuId, grupsuz)), gruplar)` biçiminde olsun.
3. Önizlemedeki grup başlığı bugün çizim sırasında `gosterilenAralik` kümesi değiştirilerek seçiliyor. Bunun yerine aynı dosyaya bir saf işlev eklensin: `grupBasligiGosterilir(sorular: OnizSoru[]): boolean[]`. Bir aralığın başlığı yalnız o aralığın ilk sorusunda gösterilir. Önce test yazılsın; aynı kaynakta iki ayrı aralık olan durum da kapsansın.
Kurallar:
- Yalnız bu üç dosyaya dokun: `src/lib/aktarim/kayit-plani.ts`, `src/lib/aktarim/kayit-plani.test.ts` ve `src/ekranlar/AktarmaPaneli.tsx`.
- Kabuk komutu çalıştırma; testleri Claude koşar. Commit yapma.
- Em dash kullanma; arayüz metinlerini değiştirme.

### Görev: Codex aktarım temizliği (agy önerisi 4)
Yalnız `src/lib/aktarim/` ve `src/lib/guvenli-html.ts` değişecek. `src/ekranlar/AktarmaPaneli.tsx` ve `src/lib/aktarim/kayit-plani.*` şu an agy'de; onlara dokunma. Davranış değişmeyecek.
1. Önce `dosya-oku.test.ts`'e iki test yaz: `.doc` uzantılı ama ZIP (docx) içerikli dosya kabul edilsin, `a.exe.doc` reddedilsin. Bu testler bugünkü davranışı kilitler; değişiklikten önce de geçmeli.
2. Kullanılmayan kodu kaldır. Önce `src/` altında gerçekten kullanılmadıklarını ara:
   - `upload-security.ts`: `validateOptikFile`, `validateImageFile`, `imageDataUriToValidatedFile`;
   - `soru-parse.ts`: `koktenSiklariAyir`;
   - `soru-aktarim-onizleme.ts`: `onizSoruyuDuzenle`.
   Yalnız bunları sınayan testler de kalkar. Kullanımda olan bir şey çıkarsa onu bırak ve son mesajda belirt.
3. `docDosyasiniCoz` içindeki dosya doğrulaması (tehlikeli ara uzantı, dosya adı, boyut, ZIP imzası), `upload-security.ts`'teki yardımcıları kullansın.
4. `soru-belge-yapisi.ts`'teki `escapeHtml`, `guvenli-html.ts`'teki `kacisla`'yı kullansın; çıktı birebir aynı kalmalı.
Komutlar:
- `npx vitest run src/lib` (agy'nin `kayit-plani` testleri yarım olabilir, onları yok say);
- `npx tsc --noEmit` (AktarmaPaneli ve kayit-plani hataları agy'nindir).
Kurallar: commit yapma, em dash kullanma. Son mesajda her maddeyi, kaldırılan işlevleri ve test sonucunu yaz.

### Görev: Codex Rust refaktörü 2 (yalnız `src-tauri/src/`) [tamamlandı, `bfe8349`]
Davranış değişmeyecek; her adımdan sonra `cargo test --manifest-path src-tauri/Cargo.toml` yeşil olmalı.
1. `komutlar.rs`'e `ile_mut` yardımcısı eklensin (`&mut Depo` isteyen komutlar için, kilit hata metni tek yerde). `geri_yukle` bunu kullansın.
2. `ayar` tablosu için `pub(crate)` anahtar okuma ve yazma yardımcıları `depo/ayar.rs`'te tanımlansın. `yedek.rs` içindeki `son_yedek` okuması ve `ON CONFLICT` yazması bunları kullansın. `son_yedek` değerinin biçimi (UTC "YYYY-AA-GG SS:DD:ss") değişmeyecek.
Kurallar: `src-tauri/src/` dışındaki dosyalara dokunma. Commit yapma. Yeni bağımlılık ekleme. Son mesajda her maddeyi ve `cargo test` sonucunu yaz.

### Görev: Codex Rust refaktörü (Adım 2, yalnız `src-tauri/src/`) [tamamlandı]
Davranış değişmeyecek. Her maddeden sonra `cargo test --manifest-path src-tauri/Cargo.toml` yeşil olmalı. `dist/` hazır, `npm run build` gerekmez.
1. Gruplu ve grupsuz toplu soru kaydı aynı işlem yolunu kullansın: grupsuz metot, boş grup listesiyle gruplu metodu çağırsın (`depo/soru.rs`, `depo/grup.rs`).
2. `sinav_getir` içindeki soru okuması ve kitapçık okuması ayrı özel işlevlere bölünsün (`depo/sinav.rs`). Önce, `ders_ad` alanı boş olan ve birden çok kitapçık içeren eski bir kaydın okunmasını doğrulayan test yazılsın; bu test bölmeden önce de geçmeli.
3. `lib.rs` içindeki açılış kodu (`kur`, `hata_kutusu`, `baslatma_hatasi_metni` ve testi) yeni `baslatma.rs` modülüne taşınsın; `lib.rs` yalnız `run()` ve komut kaydını tutsun.
4. `depo/testler.rs` konulara göre bölünsün: ders ve konu, soru ve grup, sınav, yedek. Ortak yardımcılar tek bir yerde kalsın. Test sayısı ve adları aynı kalsın.
Kurallar:
- `src-tauri/src/` dışındaki dosyalara dokunma.
- Commit yapma; Claude doğrulayıp commit eder.
- Yeni bağımlılık ekleme. Em dash kullanma.
- İş bitince son mesajda her madde için ne yaptığını ve `cargo test` sonucunu (test sayısıyla) yaz.
