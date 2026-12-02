# SignPath Foundation Başvuru ve Kurulum Rehberi

Bu rehber, HIZLITEST Windows sürümlerinin (taşınabilir `HIZLITEST.exe` ve `HIZLITEST_<surum>_x64-setup.exe`) **SignPath Foundation** tarafından ücretsiz dijital imzalanması için gereken adımları özetler.

## 1. Depoyu herkese açık (Public) hale getirme

SignPath Foundation yalnız herkese açık ve OSI onaylı açık kaynak lisanslı projeleri destekler (`zduzgun/HIZLITEST` şu an Private durumdadır).

1. Değişiklikler `main` dalına alınıp GitHub'a gönderildikten sonra GitHub üzerinde **Settings > General > Danger Zone > Change repository visibility > Make public** adımını izleyin.
2. Not: Depodaki dosyalar ve commit geçmişi kontrol edilmiştir; gerçek öğrenci veya sınav verisi (KVKK) içermez.

## 2. SignPath Foundation başvuru formu bilgileri

https://signpath.org (veya https://about.signpath.io/product/open-source) adresindeki başvuru formunda aşağıdaki hazır bilgileri kullanabilirsiniz:

- **Project Name:** `HIZLITEST`
- **Repository URL:** `https://github.com/zduzgun/HIZLITEST`
- **License:** `MIT License` (`https://github.com/zduzgun/HIZLITEST/blob/main/LICENSE`)
- **Code Signing Policy URL:** `https://github.com/zduzgun/HIZLITEST/blob/main/CODE_SIGNING_POLICY.md`
- **Short Description (English):**
  `Strictly offline Windows desktop application (Tauri 2 / Rust + React) for university faculty to create multiple-choice exam booklets (PDF, Word DOCX, and TXT answer keys) from a local SQLite question bank with zero network access.`
- **Privacy Policy:** `CODE_SIGNING_POLICY.md` içindeki "Gizlilik Politikası / Privacy Policy" bölümünü gösterin (zorunlu cümle belgede yer almaktadır).
- **Artifacts to sign:** `HIZLITEST.exe` (Windows PE application binary) and `HIZLITEST_<version>_x64-setup.exe` (NSIS Windows installer).
- **Team roles:** Committers/Reviewers and Approvers: `Zekeriya Düzgün (@zduzgun)`.

## 3. Onay sonrası SignPath paneli kurulumu

1. SignPath organizasyon panelinden **SignPath GitHub App** eklentisini `zduzgun/HIZLITEST` deposu için kurun.
2. Projeyi `hizlitest` slug'ı ile oluşturun (farklı bir slug seçerseniz Step 4'te değişken olarak tanımlayın).
3. Proje altında `release-signing` adında bir **Signing Policy** oluşturun ve `refs/tags/v*` etiketleri için otomatik onay (`Automatic Approval`) ya da web paneli onayı tanımlayın.
4. Proje **Artifact Configuration** bölümüne depodaki `.signpath/artifact-configuration.xml` dosyasını yükleyin (hem `hizlitest.exe` hem `*-setup.exe` zip içinden otomatik imzalanır).

## 4. GitHub Repository Secrets ve Variables ayarları

GitHub deposunda **Settings > Secrets and variables > Actions** altına şunları ekleyin:

- **Secrets (Zorunlu):**
  - `SIGNPATH_API_TOKEN`: SignPath kullanıcı/CI token değeri.
  - `SIGNPATH_ORGANIZATION_ID`: SignPath organizasyon UUID değeri.
- **Variables (İsteğe bağlı, varsayılanlardan farklıysa):**
  - `SIGNPATH_PROJECT_SLUG`: Varsayılanı `hizlitest`
  - `SIGNPATH_SIGNING_POLICY_SLUG`: Varsayılanı `release-signing`

## 5. İlk imzalı sürümü tetikleme ve doğrulama

1. Sürüm numarasını artırıp (ör. `0.2.1`) `v0.2.1` etiketini `origin`'e gönderin; `.github/workflows/surum.yml` içindeki imzalama adımları `SIGNPATH_API_TOKEN` ve `SIGNPATH_ORGANIZATION_ID` tanımlandığı için otomatik çalışır.
2. İndirilen `HIZLITEST.exe` veya `HIZLITEST_0.2.1_x64-setup.exe` dosyasının imzasını PowerShell'de doğrulayın:
   ```powershell
   Get-AuthenticodeSignature .\HIZLITEST.exe | Format-List Status, SignerCertificate, TimeStamperCertificate
   ```
   `Status` değeri `Valid` olmalıdır.
