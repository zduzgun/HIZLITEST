# HIZLITEST Plan 2b: Yedekleme ve dağıtım

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoca havuzunu ve sınavlarını tek dosyaya yedekleyip başka bilgisayarda geri yükleyebilsin; program yönetici izni istemeyen bir kurulum dosyası ve kurulumsuz taşınabilir bir zip olarak dağıtılabilsin.

**Architecture:** Yedek, SQLite'ın çevrimiçi yedekleme API'siyle (rusqlite `backup`) alınan tek bir `.hizlitest` dosyasıdır. Geri yükleme önce mevcut veritabanının otomatik güvenlik yedeğini alır, kaynağı doğrular (HIZLITEST şeması, sürüm), sonra açık bağlantıya geri yükler ve göçleri çalıştırır. Taşınabilir sürüm, exe'nin yanındaki bir işaret dosyasıyla veriyi exe'nin klasöründe tutar. Paketleme Tauri NSIS (currentUser) ile; sürüm etiketinde GitHub Actions kurulum dosyasını ve taşınabilir zip'i üretir.

**Tech Stack:** Plan 1/2a yığını + rusqlite `backup` özelliği, Tauri NSIS, PowerShell `Compress-Archive`.

**Spec:** `docs/superpowers/specs/2026-12-01-hizlitest-v1-design.md` (7.8, 7.9)

## Global Constraints

- Önceki planların bütün kısıtları geçerli (ağ yok, Türkçe arayüz, em dash yok, KVKK sentetik test verisi).
- Yedek dosyası uzantısı `.hizlitest`; içi geçerli bir SQLite veritabanı.
- Geri yükleme mevcut veriyi değiştirmeden önce `%APPDATA%\HIZLITEST\otomatik-yedekler\` (taşınabilirde veri klasörü altında) bir güvenlik yedeği alır; bu yedek alınamazsa geri yükleme yapılmaz.
- HIZLITEST olmayan, bozuk ya da daha yeni şema sürümlü bir dosya geri yüklenmez ve mevcut veri değişmez.
- Hatırlatma: havuzda en az bir soru varken son yedekten 14 gün geçtiyse (ya da hiç yedek yoksa ve en eski soru 14 günden eskiyse) açılışta bir şerit görünür.
- Kurulum yönetici izni istemez (NSIS `currentUser`); MSI üretilmez.
- Taşınabilir sürüm: exe ile aynı klasörde `tasinabilir.txt` varsa veri `HIZLITEST-veri\` alt klasöründedir.
- Kod imzası yok; yönerge SmartScreen uyarısının nasıl geçileceğini anlatır.

## Review Focus

1. Geri yükleme yarıda kalırsa (bozuk dosya, şema uyuşmazlığı) mevcut havuz bozulmaz (Task 1: `bozuk_yedek_mevcut_veriyi_bozmaz`).
2. Program açıkken yedek alınması tutarlı bir kopya üretir (Task 1: `yedek_acik_baglantidan_tutarli`).
3. Daha eski sürümün yedeği yeni sürüme geri yüklenir ve göç çalışır (Task 1: `eski_sema_yedegi_gocle_acilir`).
4. Geri yüklemeden sonra ekranlar yeni veriyi gösterir, eski veriyi değil (Task 3: `geri yüklemeden sonra uygulama yenilenir`).
5. Taşınabilir sürümde veri exe'nin yanına yazılır, `%APPDATA%`'ya yazılmaz (Task 4: `tasinabilir_isaret_varsa_exe_yaninda`).

---

### Task 1: Rust: yedek al, doğrula, geri yükle

**Files:** Create `src-tauri/src/depo/yedek.rs`; Modify `depo/mod.rs`, `depo/testler.rs`, `Cargo.toml` (rusqlite `backup` özelliği), `depo/ayar.rs` (son yedek zamanı).

**Interfaces:** `Depo::yedek_al(&self, hedef: &Path) -> Sonuc<()>` (sonra `ayar` tablosuna `son_yedek` = UTC ISO zaman yazar); `pub fn yedek_ozeti(kaynak: &Path) -> Sonuc<YedekOzeti>` (`{ dersSayisi, soruSayisi, sinavSayisi, semaSurumu }`); `Depo::geri_yukle(&mut self, kaynak: &Path, guvenlik_klasoru: &Path) -> Sonuc<PathBuf>` (güvenlik yedeğinin yolu); `Depo::son_yedek(&self) -> Sonuc<Option<String>>`; `DepoHata::GecersizYedek(String)`.

- [ ] **Step 1: Testler** (`tempfile`):

```rust
#[test] fn yedek_ve_geri_yukleme_gidis_donus() { /* veri yaz, yedek al, veriyi değiştir, geri yükle -> ilk veri */ }
#[test] fn yedek_acik_baglantidan_tutarli() { /* yedek alınırken bağlantı açık; yedekten açılan Depo aynı sayıları verir */ }
#[test] fn geri_yukleme_once_guvenlik_yedegi_alir() { /* dönen yol var ve o yedek eski veriyi içerir */ }
#[test] fn bozuk_yedek_mevcut_veriyi_bozmaz() { /* metin dosyası, boş SQLite, HIZLITEST olmayan SQLite -> GecersizYedek; veri aynı */ }
#[test] fn yeni_sema_yedegi_reddedilir() { /* user_version'ı ileri alınmış dosya -> GecersizYedek */ }
#[test] fn eski_sema_yedegi_gocle_acilir() { /* yalnız 1. göçle kurulmuş dosya geri yüklenir, ders_ad sütunu gelir */ }
#[test] fn son_yedek_zamani_kaydedilir() { /* yedekten önce None, sonra Some */ }
```

- [ ] **Step 2:** FAIL. **Step 3:** Uygula: doğrulama ayrı bir salt-okunur bağlantıyla yapılır (`soru`, `ders`, `sinav` tabloları var, `user_version` <= mevcut göç sayısı); geri yükleme `restore` + `goc().to_latest`. **Step 4:** PASS. Commit.

### Task 2: Yedek hatırlatma kuralı

**Files:** Create `src/lib/yedek-hatirlat.ts` (+ test).

**Interfaces:** `yedekHatirlatmasiGerekir(d: { sonYedek: string | null; soruSayisi: number; enEskiSoru: string | null }, simdi: Date, gun = 14): boolean`.

- [ ] Testler: soru yoksa hiç; hiç yedek yok ve en eski soru 14 günden yeni -> hayır; 14 günden eski -> evet; son yedek 13 gün önce -> hayır, 15 gün önce -> evet. FAIL -> uygula -> PASS. Commit.

### Task 3: Tauri komutları ve Ayarlar ekranı

**Files:** Modify `komutlar.rs`, `lib.rs` (Depo'yu `geri_yukle` için `&mut` alır), `capabilities/default.json` (`dialog:allow-open`), `src/lib/depo.ts`, `src/ekranlar/Ayarlar.tsx` (+ test), `src/App.tsx` (hatırlatma şeridi + test). Rust: `yedek_durumu() -> YedekDurumu { sonYedek, soruSayisi, enEskiSoru }`.

- [ ] Testler (taklit): "Yedekle" kaydet diyaloğu `.hizlitest` önerir ve `yedek_al` çağırır, başarı iletisi; "Geri yükle" önce özeti gösterir ("X ders, Y soru, Z sınav; mevcut veri değiştirilecek, önce otomatik yedek alınır"), onaylanınca `geri_yukle`, sonra uygulama yenilenir; iptal edilirse çağrı yok; hatalı dosya iletisi; App şeridi kurala göre görünür, "Şimdi yedekle" Ayarlar'a götürür, "Sonra" o oturum için gizler. FAIL -> uygula -> PASS. Commit.

### Task 4: Taşınabilir veri klasörü

**Files:** Modify `src-tauri/src/veri_klasoru.rs`, `lib.rs`.

**Interfaces:** `pub fn veri_klasoru_sec(exe_klasoru: Option<&Path>, appdata: Option<&Path>) -> io::Result<PathBuf>`; işaret dosyası `tasinabilir.txt`, veri alt klasörü `HIZLITEST-veri`.

- [ ] Testler: `tasinabilir_isaret_varsa_exe_yaninda`, `isaret_yoksa_appdata`, `appdata_yoksa_hata`. FAIL -> uygula -> PASS. Commit.

### Task 5: Paketleme ayarları ve taşınabilir paket betiği

**Files:** Modify `src-tauri/tauri.conf.json` (`bundle.targets: ["nsis"]`, `windows.nsis.installMode: "currentUser"`, `languages: ["Turkish"]`, `webviewInstallMode: embedBootstrapper`, yayıncı/açıklama), `src/tauri-ayar.test.ts`; Create `scripts/tasinabilir-paket.ps1`, `docs/KURULUM.md`.

- [ ] Sözleşme testleri: hedef yalnız `nsis`, `currentUser`, Türkçe. FAIL -> uygula -> PASS.
- [ ] Betik: `npm run tauri build` çıktısındaki `hizlitest.exe` + `tasinabilir.txt` + `KURULUM.md` -> `HIZLITEST-tasinabilir-<sürüm>.zip`.
- [ ] Gerçek derleme: `npm run tauri build` ve betik yerelde çalışır; kurulum dosyası yönetici izni istemeden kurulur (kullanıcı denetimi), taşınabilir zip'teki exe başka bir klasörden açılır ve veriyi `HIZLITEST-veri`'ye yazar.
- [ ] `docs/KURULUM.md`: kurulum, SmartScreen ("Ek bilgi" -> "Yine de çalıştır"), taşınabilir kullanım, yedekleme. Commit.

### Task 6: Sürüm iş akışı

**Files:** Create `.github/workflows/surum.yml`.

- [ ] `v*` etiketinde windows-latest: `npm ci`, testler, `npm run tauri build`, betik, `gh release create` ile kurulum dosyası + zip. Yerelde YAML sözdizimi denetlenir; gerçek çalışma ilk etikette görülür (ledger).
