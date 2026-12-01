# HIZLITEST: ajanlar için çalışma rehberi

Bu dosya, bu depoda çalışan bütün yapay zekâ ajanları içindir (Claude Code, Codex, Antigravity). Hepsi aynı kurallara uyar.

## Ürün
Öğretim üyesinin kendi dersi için çoktan seçmeli sınav hazırladığı Windows masaüstü programı. İnternet ve hesap gerektirmez; bütün veri kullanıcının bilgisayarında kalır. Hedef kullanıcı: Diş Hekimliği 1-2. sınıf hocaları. Sınavlar ders ders hazırlanır.
Tasarım: `docs/superpowers/specs/2026-12-01-hizlitest-v1-design.md`. Planlar: `docs/superpowers/plans/`.

## Mimari
- **Tauri 2** kabuğu (`src-tauri/`, Rust) + **React 19 / TypeScript** arayüz (`src/`).
- Veri: SQLite (`rusqlite`, `src-tauri/src/depo/`); şema göçleri `sema.rs` içindedir. Var olan bir göç asla değiştirilmez, yeni değişiklik yeni göçle eklenir.
- Arayüz ile Rust arasındaki tek köprü: `src/lib/depo.ts` (istemci) ↔ `src-tauri/src/komutlar.rs` (komutlar). Komut adları iki tarafta birebir aynıdır.
- Kitapçık üretimi saf TypeScript'tir (`src/lib/kitapcik.ts`, `kitapcik-html.ts`); PDF'i WebView2 basar (`src-tauri/src/pdf.rs`).
- Word aktarma: `src/lib/aktarim/` (MediCalender ayrıştırıcısından taşındı). EMF/WMF resimleri Rust'ta PNG'ye çevrilir (`emf.rs`).
- Ekranlar: `src/ekranlar/` (Havuz, SoruDuzenle, SinavHazirla, Sinavlarim, Ayarlar, AktarmaPaneli). `App.tsx` sekmeleri açık tutar.
- Veri klasörü: kurulumda `%APPDATA%\HIZLITEST`; exe'nin yanında `tasinabilir.txt` varsa `HIZLITEST-veri` (`veri_klasoru.rs`).

## Komutlar
- Arayüz testleri: `npm test` (Vitest). Tip denetimi: `npx tsc --noEmit`.
- Rust testleri: önce `npm run build` (Rust testleri `dist/` ister), sonra `cargo test --manifest-path src-tauri/Cargo.toml`.
- Geliştirme: `npm run tauri dev`. Sürüm derlemesi: `npm run tauri build`; taşınabilir zip: `scripts/tasinabilir-paket.ps1`.
- CI: `.github/workflows/ci.yml` (windows-latest). Sürüm: `v*` etiketi `surum.yml`'yi çalıştırır.

## Kesin kurallar
- Program ağa çıkmaz. CSP ağı kapatır; ağ isteyen kütüphane eklenmez.
- Arayüz metinleri Türkçedir. Metinlerde em dash (—) kullanılmaz.
- Testlerde ve örneklerde gerçek öğrenci verisi yoktur (KVKK); yalnız sentetik veri.
- Davranış değişikliği TDD ile yapılır: önce başarısız test, sonra kod. Refaktör davranışı değiştirmez ve bütün testler her adımda yeşil kalır.
- Sınav kaydı değişmezdir: soru içeriği ve ders adı sınava kopyalanır, sonradan değişmez.
- `main` dalına doğrudan yazılmaz. Her iş kendi dalında yapılır; birleştirme, etiket ve gönderme kararını kullanıcı verir.
- Başka bir ajanın açık dalındaki dosyalara, o ajan bitirmeden dokunulmaz.

## Ortak geliştirme
- İş bölümü ve devir notları `docs/ortak-gelistirme.md` dosyasında tutulur. Her ajan bir işe başlarken orada kendi satırını açar, bitirince sonucunu (dal, commit, test sonucu) yazar.
- Bir ajanın ürettiği değişikliği başka bir ajan inceler. İnceleme bulgusu dosya:satır, somut senaryo ve önerilen düzeltmeyle yazılır.
- Görev verilen ajan doğrudan bu çalışma ağacındaki dosyaları düzenler. Ayrı bir klon, worktree ya da dal açmaz; commit ve dal işlerini görevi veren ajan yapar. Git dizini salt okunur görünüyorsa bu beklenen durumdur.
