# HIZLITEST Microsoft Store Yayınlama Rehberi

Microsoft Store üzerinden yüklenen uygulamalar Windows tarafından doğrulanan Microsoft dijital imzasıyla dağıtılır; böylece kullanıcıların bilgisayarlarında "Bilinmeyen yayımcı / SmartScreen" uyarısı çıkmaz.

## 1. Ücretsiz bireysel geliştirici hesabı açma

1. https://storedeveloper.microsoft.com adresine gidip **Get started for free** ile kişisel Microsoft hesabınızla oturum açın (bireysel geliştirici hesabı artık ücretsizdir).
2. Hesap türü olarak **Individual developer** seçin ve ekrandaki resmi kimlik + selfie doğrulama adımını tamamlayın.
3. Doğrulama bitince Partner Center yönetim paneline yönlendirilirsiniz.

## 2. Uygulama adını ayırma ve kimlik bilgilerini alma

1. Partner Center > **Apps and games > New product > MSIX or PWA app** bölümünde `HIZLITEST` adını ayırın (Reserve app name).
2. Uygulama sayfasında **Product management > Product identity** bölümünü açın ve aşağıdaki üç değeri not alın:
   - **Package/Identity/Name** (ör. `12345ZekeriyaDuzgun.HIZLITEST`)
   - **Package/Identity/Publisher** (ör. `CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX`)
   - **PublisherDisplayName** (ör. `Zekeriya Düzgün`)

## 3. Store için `.msix` paketini üretme

### Yöntem A: Yerel bilgisayarda tek komutla
Ön yüz ve `hizlitest.exe` derlendikten sonra (`npx tauri build --no-bundle`) kendi Partner Center kimlik bilgilerinizle şu komutu çalıştırın:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\msix-paket.ps1 `
  -PaketAdi "<Product identity içindeki Name>" `
  -Yayimci "<Product identity içindeki Publisher>" `
  -YayimciGorunenAd "Zekeriya Düzgün"
```

Çıktı `dist-paket\HIZLITEST-<surum>-x64.msix` olarak oluşur.

### Yöntem B: GitHub Actions (`surum.yml`) ile otomatik üretim
GitHub deposunda **Settings > Secrets and variables > Actions > Variables** altına şu üç değişkeni eklerseniz her `v*` etiketinde `.msix` paketi de otomatik üretilir ve workflow çıktısı (`msix-microsoft-store` artifact) olarak indirilebilir:

- `MSIX_PACKAGE_NAME`: Partner Center **Name** değeri
- `MSIX_PUBLISHER`: Partner Center **Publisher** (`CN=...`) değeri
- `MSIX_PUBLISHER_DISPLAY_NAME`: Görünen yayımcı adı (varsayılanı `Zekeriya Düzgün`)

## 4. Partner Center gönderim formunda kullanılacak bilgiler

- **Privacy Policy URL:**
  `https://github.com/zduzgun/HIZLITEST/blob/main/CODE_SIGNING_POLICY.md`
- **Pricing and availability:** Free (Ücretsiz), Markets: Türkiye (veya Tüm pazarlar).
- **System requirements / WebView2:** Windows 10 sürüm 19041+ (`x64`), Microsoft Edge WebView2 (çoğu Windows 10/11 sistemde hazır gelir).
- **`runFullTrust` (Restricted Capability) açıklaması:**
  Store sertifikasyon sorusunda uygulama neden `runFullTrust` istiyor diye sorulduğunda aşağıdaki İngilizce açıklamayı yapıştırabilirsiniz:
  > This is a strictly offline desktop application built with the Tauri 2 framework (Rust backend + WebView2 UI). It requires `runFullTrust` to run the native desktop binary and WebView2 printing API (`PrintToPdf`), store the user's question bank in a local SQLite database inside `%APPDATA%\HIZLITEST`, and read/write user-selected `.docx`, `.doc`, `.txt`, `.zip`, and `.hizlitest` backup files via system file dialogs. The app makes zero network connections.
- **İmzalama notu:** Partner Center'a yüklenen `.msix` dosyasını ayrıca yerel bir sertifikayla imzalamanız gerekmez; Microsoft Store onay sonrası paketi kendi güvenilir mağaza sertifikasıyla otomatik imzalar.
