# HIZLITEST Plan 1: Çekirdek (iskelet, teknik doğrulamalar, havuz, kitapçık, PDF)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hocanın elle soru girip havuzda biriktirdiği, sınav için soru seçtiği ve soru/şık sırası karıştırılmış kapaklı kitapçıklarla cevap anahtarını PDF olarak aldığı, çevrimdışı çalışan Windows programının ilk uçtan uca sürümü.

**Architecture:** Tauri 2. `src-tauri/` Rust: SQLite veri katmanı, sınav kaydı doğrulaması, HTML'den PDF'e yazdırma (WebView2), EMF'den PNG'ye çevirme. `src/` React + TypeScript: ekranlar ve saf iş mantığı (karıştırma, rastgele doldurma, basım HTML'i). Ekran veritabanına yalnız Tauri komutlarıyla ulaşır.

**Tech Stack:** Tauri 2, Rust (stable, MSVC), rusqlite (`bundled`), rusqlite_migration, windows / webview2-com crate'leri, serde; Vite, React 18, TypeScript, Tailwind, TipTap 2, DOMPurify, Vitest + jsdom, `@fontsource/noto-sans`, `@tauri-apps/plugin-dialog`.

**Spec:** `docs/superpowers/specs/2026-12-01-hizlitest-v1-design.md`

**Kapsam dışı, Plan 2'ye kalan:** Word (.docx) ve düz metin aktarma (MediCalender ayrıştırıcısının taşınması, EMF çevirmenin aktarmaya bağlanması, ortak aralıktan grup önerisi), havuzda "grup yap" arayüzü, yedekleme/geri yükleme ve hatırlatma, NSIS kurulum + taşınabilir zip dağıtımı. Plan 1 bunların zeminini (veri modelinde grup alanları, karıştırma motorunda grup desteği, `emf_png` fonksiyonu) hazırlar.

## Global Constraints

- Arayüz ve kullanıcıya görünen bütün metinler Türkçe; metinlerde uzun tire (em dash) kullanılmaz.
- Program hiçbir ağ isteği yapmaz. `tauri.conf.json` CSP: `default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src ipc: http://ipc.localhost`.
- Kurulum ve çalışma yönetici yetkisi istemez.
- Veri klasörü `%APPDATA%\HIZLITEST`, veritabanı `%APPDATA%\HIZLITEST\hizlitest.db`.
- Tauri tanımlayıcısı `com.zduzgun.hizlitest`, ürün adı `HIZLITEST`.
- Varsayılanlar: şık sayısı 5 (4 seçilebilir), kitapçık sayısı 4 (A-D; 1-5 arası, harfler `A B C D E`), rastgele doldurmada son 2 sınavda kullanılan sorular hariç.
- Bir sınavdaki bütün soruların şık sayısı aynıdır.
- Her soruda tam olarak bir doğru şık vardır.
- Kitapçık tohumu sabit değildir; `crypto.getRandomValues` ile her kitapçık ayrı tohum alır. A kitapçığı da karıştırılır.
- Sınav kaydı değişmezdir: soru içeriği kayıt anında `sinav_soru`'ya kopyalanır.
- Biçim (kalın, altı çizili, italik, `<sub>`, `<sup>`, Yunan harfleri, µ) kökte ve şıklarda PDF'e geçer. Gömülü yazı tipi Noto Sans (OFL), `latin`, `latin-ext`, `greek` alt kümeleri, 400 ve 700, normal ve italik.
- KVKK: depoya ve testlere gerçek öğrenci verisi ya da gerçek sınav dosyası girmez; bütün test verisi sentetik.
- Depo YandexDisk eşitlenen klasörde: `node_modules` ve `src-tauri/target` eşitleme dışına alınır (kullanıcı adımı, Task 1).

## Review Focus

1. Havuzda soru düzeltilir ya da silinirse eski sınav ilk basıldığı gibi yeniden basılır (Task 5: `sinav_icerigi_soru_degisince_bozulmaz`, `sinav_kaynak_soru_silinince_yuklenir`).
2. Rastgele doldurmada uygun soru yetmezse program sessizce eksik doldurmaz, hangi konuda kaç soru eksik olduğunu söyler (Task 8: `yetersiz soruda YetersizSoruHatasi`).
3. Tek başına sayfadan uzun bir soru ya da büyük resim kırpılmaz (Task 7: `resimler sayfaya sığacak şekilde sınırlanır`).
4. Kök ya da şık HTML'inde betik, olay özniteliği ya da dış kaynaklı resim varsa basıma geçmez (Task 7: `betik ve dış kaynak temizlenir`).
5. Ders ya da sınav adında `/ \ : * ? " < > |` veya Türkçe karakter varsa önerilen PDF dosya adı geçerli olur (Task 7: `guvenliDosyaAdi`).

---

## Dosya yapısı

```
HIZLITEST/
├─ package.json, vite.config.ts, tsconfig.json, index.html, tailwind ayarı
├─ .github/workflows/ci.yml          windows-latest: npm test + cargo test
├─ src/
│  ├─ main.tsx, App.tsx              sekmeler: Havuz, Sınav Hazırla, Sınavlarım, Ayarlar
│  ├─ lib/
│  │  ├─ tipler.ts                   ortak DTO tipleri (Rust ile birebir, camelCase)
│  │  ├─ kitapcik.ts                 karıştırma motoru (saf)
│  │  ├─ rastgele-doldur.ts          havuzdan seçim (saf)
│  │  ├─ guvenli-html.ts             DOMPurify izin listesi
│  │  ├─ yazi-tipi.ts                Noto Sans @font-face CSS'i (data URL)
│  │  ├─ kitapcik-html.ts            basım HTML'i: kapak, sorular, cevap anahtarı (saf)
│  │  ├─ dosya-adi.ts                guvenliDosyaAdi
│  │  ├─ depo.ts                     Tauri komut istemcisi
│  │  └─ pdf.ts                      kaydet diyaloğu + html_pdf_yaz çağrısı
│  ├─ bilesenler/ZenginMetin.tsx     TipTap (kök ve şıklar için)
│  └─ ekranlar/Havuz.tsx, SoruDuzenle.tsx, SinavHazirla.tsx, Sinavlarim.tsx, Ayarlar.tsx
└─ src-tauri/
   ├─ Cargo.toml, tauri.conf.json, capabilities/default.json
   └─ src/
      ├─ main.rs, lib.rs             komut kaydı, Depo durumu
      ├─ veri_klasoru.rs
      ├─ depo/{mod.rs, sema.rs, ders.rs, soru.rs, sinav.rs, ayar.rs}
      ├─ komutlar.rs                 ince Tauri komutları
      ├─ pdf.rs                      HTML -> PDF (WebView2 PrintToPdf)
      └─ emf.rs                      EMF -> PNG (GDI+)
```

## Ortak tipler (Task 4-8'in sözleşmesi)

`src/lib/tipler.ts` ve Rust karşılıkları (`#[serde(rename_all = "camelCase")]`):

```ts
export type Secenek = { html: string; dogru: boolean };
export type Ders = { id: number; ad: string };
export type Konu = { id: number; dersId: number; ad: string };
export type Soru = {
  id: number; dersId: number; konuId: number | null;
  kokHtml: string; secenekler: Secenek[]; siklariKaristirma: boolean;
  grupId: number | null; grupSira: number | null; grupOrtakHtml: string | null; // soru_grubu'ndan okunur
  sonKullanimSirasi: number | null; // bu dersin sınavları içinde, en yeni sınav = 1
};
export type SoruGirdi = Omit<Soru, "id" | "sonKullanimSirasi" | "grupOrtakHtml"> & { id: number | null };
export type EvrakSoru = {
  kaynakSoruId: number | null; kokHtml: string; secenekler: Secenek[];
  siklariKaristirma: boolean; grupAnahtari: string | null; grupSira: number | null;
  grupOrtakHtml: string | null;
};
export type KitapcikOge = { soruSira: number; sikDizilimi: number[]; dogruHarf: string };
// soruSira: EvrakSoru dizisindeki 0-tabanlı indeks; sikDizilimi[gosterilen] = orijinal indeks
export type Kitapcik = { harf: string; ogeler: KitapcikOge[] };
export type KapakAlanlari = {
  ustSatirlar: string[]; // varsayılan ["T.C.", "GİRESUN ÜNİVERSİTESİ", "DİŞ HEKİMLİĞİ FAKÜLTESİ"]
  sinavAdi: string; tarih: string; sureDakika: number; yonergeler: string[];
};
export type SinavGirdi = {
  dersId: number; ad: string; tarih: string; sureDakika: number; kapak: KapakAlanlari;
  sikSayisi: 4 | 5; sorular: EvrakSoru[]; kitapciklar: Kitapcik[];
};
export type SinavOzet = { id: number; dersAd: string; ad: string; tarih: string; kitapcikSayisi: number; soruSayisi: number };
export type SinavKaydi = SinavGirdi & { id: number; dersAd: string; olusturma: string };
```

---

### Task 1: Araç zinciri, Tauri iskeleti ve CI

**Files:**
- Create: Tauri 2 React-TS şablonu kökte (`package.json`, `src/`, `src-tauri/`), `.github/workflows/ci.yml`, `src/lib/ornek.test.ts`
- Modify: `.gitignore` (değişmez; şablonun ekledikleri birleştirilir)

**Interfaces:**
- Produces: çalışan `npm test` (Vitest, jsdom), `cargo test` (`src-tauri/`), `npm run tauri dev`.

- [ ] **Step 1: Kullanıcı onayıyla derleme araçlarını kur.** Visual Studio 2022 Build Tools, "Desktop development with C++" iş yükü (MSVC + Windows SDK) ve `rustup` (stable-x86_64-pc-windows-msvc). Kurulum kullanıcıdan açık onay alınarak yapılır; Build Tools yönetici izni isteyebilir, o adımı kullanıcı onaylar.
  Doğrulama: `cargo --version` ve `rustc --version` sürüm basar; `link.exe` bulunur (`cargo new` ile boş projede `cargo build` geçer, sonra silinir).
- [ ] **Step 2: Kullanıcı adımı:** YandexDisk'te `D:\BULUT_DEPO\PROJE\HIZLITEST\node_modules` ve `...\src-tauri\target` eşitleme dışı yapılır (klasörler oluştuktan sonra, Step 4 sonrası hatırlatılır).
- [ ] **Step 3: İskeleti kur:** `npm create tauri-app@latest` (React, TypeScript, npm) geçici klasöre; içeriği depo köküne taşı. `tauri.conf.json`: `productName` `HIZLITEST`, `identifier` `com.zduzgun.hizlitest`, Global Constraints'teki CSP, pencere başlığı `HIZLITEST`. Vitest + jsdom + Tailwind ekle; `package.json` betiği `"test": "vitest run"`.
- [ ] **Step 4: Duman testleri yaz:** `src/lib/ornek.test.ts` içinde `expect(1 + 1).toBe(2)`; `src-tauri/src/lib.rs` içinde `#[test] fn duman() { assert_eq!(2 + 2, 4); }`.
- [ ] **Step 5: Çalıştır:** `npm test` -> 1 passed; `cd src-tauri; cargo test` -> 1 passed; `npm run tauri dev` -> "HIZLITEST" başlıklı pencere açılır.
- [ ] **Step 6: CI:** `.github/workflows/ci.yml`, `windows-latest`, adımlar: checkout, setup-node 22, `npm ci`, `npm test`, `dtolnay/rust-toolchain@stable`, `cargo test --manifest-path src-tauri/Cargo.toml`.
- [ ] **Step 7: Commit + push**, CI yeşil.

```bash
git add -A
git commit -m "İskelet: Tauri 2 + React + Vitest + CI"
```

### Task 2: Teknik doğrulama A: HTML'den PDF (WebView2 PrintToPdf)

**Files:**
- Create: `src-tauri/src/pdf.rs`, `src/lib/pdf.ts`, `src/gelistirme/DenemePdf.tsx` (yalnız `import.meta.env.DEV`)
- Modify: `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml` (`webview2-com`, `windows`), `capabilities/default.json` (`dialog:allow-save`)

**Interfaces:**
- Produces: Tauri komutu `html_pdf_yaz(html: String, hedef: String) -> Result<(), String>`; TS `pdfOlarakKaydet(html: string, onerilenAd: string): Promise<string | null>` (kaydet diyaloğu, iptalde `null`, başarıda yol).

- [ ] **Step 1: `pdf.rs`'te birim test:** `gecici_html_yolu()` `%TEMP%\HIZLITEST\yazdir-<rastgele>.html` döndürür ve `yazdirma_ayarlari()` A4 (8.27 x 11.69 inç), kenar boşluğu 0 (boşluklar CSS `@page` ile), üst/alt bilgi kapalı, arka plan açık değerlerini taşır.

```rust
#[test] fn yazdirma_ayarlari_a4_ve_ustbilgisiz() {
    let a = yazdirma_ayarlari();
    assert!((a.sayfa_genislik_inc - 8.27).abs() < 0.01);
    assert!((a.sayfa_yukseklik_inc - 11.69).abs() < 0.01);
    assert!(!a.ust_alt_bilgi); assert!(a.arka_plan);
}
```

- [ ] **Step 2:** `cargo test yazdirma_ayarlari` -> FAIL (tanımsız).
- [ ] **Step 3: Uygula.** HTML geçici dosyaya yazılır; görünmez bir `WebviewWindow` (`visible(false)`) oluşturulur; `with_webview` ile `ICoreWebView2` alınıp dosyanın `file:///` adresine `Navigate` edilir; `NavigationCompleted` geldiğinde `ICoreWebView2_7::PrintToPdf(hedef, ayarlar)` çağrılır; tamamlanınca pencere kapatılır, geçici dosya silinir. Sonuç bir `oneshot` kanalıyla komuta döner; 30 sn zaman aşımı hata döndürür.
- [ ] **Step 4:** `cargo test` -> PASS.
- [ ] **Step 5: Gerçek doğrulama (elle, belgelenir).** Geliştirme ekranındaki "Deneme PDF'i" düğmesi şu HTML'i basar: Noto Sans gömülü (Task 7'nin `fontFaceCss()` hazır değilse geçici olarak tek woff2), metin `Çğıİöşü ÇĞIİÖŞÜ`, `<strong>DEĞİLDİR</strong>`, `<u>YANLIŞTIR</u>`, `<em>in vitro</em>`, `H<sub>2</sub>O`, `Ca<sup>2+</sup>`, `α-heliks β-tabaka γ µm`, 2 sütunlu yerleşimde 40 soruluk sentetik içerik, bir PNG resim. Beklenen: PDF açılır, bütün karakterler doğru, kalın/altı çizili/italik/alt/üst simge görünür, hiçbir soru sütun ya da sayfa arasında bölünmez, üst/alt bilgi (tarih, URL) yoktur. Ekran görüntüsü kullanıcıya gösterilir.
- [ ] **Step 6: Karar kapısı.** Step 5 geçmezse dur, kullanıcıya bildir: tasarımın 7.6'daki yedek yol (jsPDF + zengin metin çizici) için plan revize edilir. Geçerse devam.
- [ ] **Step 7: Commit.**

### Task 3: Teknik doğrulama B: EMF'den PNG (GDI+)

**Files:**
- Create: `src-tauri/src/emf.rs`
- Modify: `src-tauri/Cargo.toml` (`windows` özellikleri: `Win32_Graphics_Gdi`, `Win32_Graphics_GdiPlus`, `Win32_System_Com`; dev: `png`)

**Interfaces:**
- Produces: `pub fn emf_png(emf: &[u8], azami_kenar: u32) -> Result<Vec<u8>, EmfHata>` (Plan 2'deki Word aktarma kullanır; EMF ve WMF girdisi kabul eder).

- [ ] **Step 1: Sentetik EMF üreten test yardımcısı ve testler.** Yardımcı `ornek_emf() -> Vec<u8>`: `CreateEnhMetaFileW(None, ...)`, 400x200 birimlik alana siyah dolu dikdörtgen + kırmızı çizgi çizer, `CloseEnhMetaFile`, `GetEnhMetaFileBits` ile bayt döndürür. Gerçek Word dosyası kullanılmaz.

```rust
#[test] fn emf_png_imzali_ve_bos_degil() {
    let png = emf_png(&ornek_emf(), 1200).unwrap();
    assert_eq!(&png[..8], b"\x89PNG\r\n\x1a\n");
    let (w, h, piksel) = png_coz(&png);
    assert!(w > 0 && h > 0 && w.max(h) <= 1200);
    assert!(piksel.chunks(4).any(|p| p[0] < 50 && p[1] < 50 && p[2] < 50)); // koyu dikdörtgen çizilmiş
}
#[test] fn bozuk_girdi_hata_dondurur() { assert!(emf_png(b"emf degil", 1200).is_err()); }
```

- [ ] **Step 2:** `cargo test emf` -> FAIL.
- [ ] **Step 3: Uygula.** GDI+ başlat, `GdipCreateMetafileFromStream` ile yükle, doğal boyutun 2 katı ölçek (en uzun kenar `azami_kenar`'ı geçmez), beyaz zemin bitmap'e çiz, PNG kodlayıcıyla belleğe kaydet. Aynı yaklaşım MediCalender `analiz/docx_gorsel.py`'deki LibreOffice yolunun (native x2, kenar ≤ 3000) karşılığıdır.
- [ ] **Step 4:** `cargo test emf` -> PASS. CI'da da geçer (windows-latest).
- [ ] **Step 5: Karar kapısı.** Geçmezse dur, kullanıcıya bildir; Plan 2'de EMF resimleri için yalnız uyarı yolu kalır (tasarım 7.7).
- [ ] **Step 6: Commit.**

### Task 4: Karıştırma motoru

**Files:**
- Create: `src/lib/tipler.ts`, `src/lib/kitapcik.ts`, `src/lib/kitapcik.test.ts`

**Interfaces:**
- Produces: `kitapciklariDerle(sorular: EvrakSoru[], harfler: string[], rastgeleUret?: () => () => number): Kitapcik[]`; `HARFLER = ["A","B","C","D","E"] as const`; `grupYonergesi(ilk: number, son: number): string` -> `` `${ilk}-${son}. soruları aşağıdaki metne göre yanıtlayınız.` ``
- `rastgeleUret` her kitapçık için ayrı bir üreteç döndürür; varsayılanı `crypto.getRandomValues` ile 32 bit tohum alıp mulberry32 kurar.

- [ ] **Step 1: Testleri yaz** (`kitapcik.test.ts`, sentetik 30 soru, 5 şık; 3 soru `siklariKaristirma: false`; bir grup `g1` 3 sorulu `grupSira` 0,1,2):

```ts
it("her kitapçık soruların bir permütasyonu", () => {
  for (const k of kitapciklariDerle(sorular, ["A","B","C","D"]))
    expect([...k.ogeler.map(o => o.soruSira)].sort((a,b)=>a-b)).toEqual([...Array(30).keys()]);
});
it("cevap anahtarı doğru şıkkı gösterir", () => {
  for (const k of kitapciklariDerle(sorular, ["A","B"])) for (const o of k.ogeler) {
    const orij = o.sikDizilimi[HARFLER.indexOf(o.dogruHarf as never)];
    expect(sorular[o.soruSira].secenekler[orij].dogru).toBe(true);
  }
});
it("şıkları karıştırma kapalı soruda şıklar yerinde", () => { /* sikDizilimi == [0,1,2,3,4] */ });
it("grup tek blok, iç sıra korunur", () => { /* g1 soruları ardışık ve grupSira artan */ });
it("A dahil iki üretim farklı", () => {
  const a1 = kitapciklariDerle(sorular, ["A"])[0], a2 = kitapciklariDerle(sorular, ["A"])[0];
  expect(a1.ogeler.map(o => o.soruSira)).not.toEqual(a2.ogeler.map(o => o.soruSira));
});
it("aynı tohum aynı sonuç (yeniden üretilebilir test)", () => { /* sabit rastgeleUret ile iki çağrı eşit */ });
it("grup yönergesi", () => expect(grupYonergesi(5, 7)).toBe("5-7. soruları aşağıdaki metne göre yanıtlayınız."));
it("boş liste ve geçersiz harf hata verir", () => { /* [] -> throw; "F" -> throw */ });
```

- [ ] **Step 2:** `npx vitest run src/lib/kitapcik.test.ts` -> FAIL.
- [ ] **Step 3: Uygula.** Birimler: grupsuz her soru tek birim, her `grupAnahtari` için `grupSira`'ya göre sıralı tek birim. Birimler Fisher-Yates ile karıştırılır, sonra düzleştirilir; her soruda `siklariKaristirma` ise şık indeksleri ayrı Fisher-Yates ile karıştırılır. Üreteç her kitapçık için yeniden çağrılır.
- [ ] **Step 4:** testler PASS.
- [ ] **Step 5: Commit.**

### Task 5: Veri katmanı (Rust)

**Files:**
- Create: `src-tauri/src/veri_klasoru.rs`, `src-tauri/src/depo/{mod.rs, sema.rs, ders.rs, soru.rs, sinav.rs, ayar.rs}`
- Modify: `src-tauri/Cargo.toml` (`rusqlite` `bundled`, `rusqlite_migration`, `serde`, `serde_json`, `thiserror`)

**Interfaces:**
- Produces: `Depo::ac(yol: &Path) -> Result<Depo>`, `Depo::bellekte() -> Result<Depo>` (test için); `ders_listele`, `ders_ekle(ad)`, `konu_listele(ders_id)`, `konu_ekle(ders_id, ad)`, `soru_listele(ders_id, sik_sayisi: Option<u8>) -> Vec<Soru>`, `soru_kaydet(&SoruGirdi) -> i64`, `soru_sil(id)`, `sinav_kaydet(&SinavGirdi) -> i64`, `sinav_listele() -> Vec<SinavOzet>`, `sinav_getir(id) -> SinavKaydi`, `ayar_getir() -> KapakAlanlari`, `ayar_kaydet(&KapakAlanlari)`. Tipler "Ortak tipler"deki adlarla, `veri_klasoru() -> PathBuf` = `%APPDATA%\HIZLITEST` (yoksa oluşturur).
- Şema tasarımın 7.3'üne uyar; `sinav_soru.kaynak_soru_id` `ON DELETE SET NULL`; `secenek` `ON DELETE CASCADE`; `PRAGMA foreign_keys = ON`. Şık dizilimi ve kapak alanları JSON metin sütunu.

- [ ] **Step 1: Testler** (`Depo::bellekte()`, sentetik ders "Anatomi"):

```rust
#[test] fn soru_tek_dogru_sik_ister() { /* 0 ya da 2 doğru şıkla soru_kaydet -> Err(DepoHata::DogruSikSayisi) */ }
#[test] fn sik_sayisi_4_ya_da_5() { /* 3 şık -> Err */ }
#[test] fn soru_listele_sik_sayisina_gore_suzer() { /* 4 ve 5 şıklı karışık, Some(4) yalnız 4'lüleri döndürür */ }
#[test] fn sinav_icerigi_soru_degisince_bozulmaz() {
    // soru kaydet, sınava koy, soruyu düzelt -> sinav_getir eski kokHtml'i döndürür
}
#[test] fn sinav_kaynak_soru_silinince_yuklenir() { /* soru_sil sonrası sinav_getir Ok, kaynakSoruId None */ }
#[test] fn sinav_kaydi_tutarsiz_kitapcigi_reddeder() {
    // soruSira permütasyon değil, sikDizilimi permütasyon değil, dogruHarf yanlış ya da
    // şık sayısı sınavınkinden farklı -> Err(DepoHata::GecersizKitapcik)
}
#[test] fn son_kullanim_sirasi() { /* iki sınav: ilkinde S1, ikincisinde S2 -> S2=1, S1=2, kullanılmayan None */ }
#[test] fn ayar_varsayilan_ve_kalici() { /* ilk ayar_getir varsayılan üst satırları döndürür; kaydet-oku eşit */ }
#[test] fn dosyadaki_depo_yeniden_acilir() { /* tempdir'de ac, yaz, kapat, ac, oku */ }
```

- [ ] **Step 2:** `cargo test depo` -> FAIL.
- [ ] **Step 3: Uygula.** `sinav_kaydet` tek işlemde (transaction) doğrular ve yazar; doğrulama hatasında hiçbir satır yazılmaz. Varsayılan yönergeler `ayar.rs`'te sabit: "Kitapçık türünüzü cevap kâğıdına işaretleyiniz.", "Her sorunun {N} seçeneği vardır, yalnız biri doğrudur.", "Cevaplarınızı cevap kâğıdına kurşun kalemle işaretleyiniz.", "Sınav süresi {S} dakikadır." (`{N}` ve `{S}` basımda doldurulur).
- [ ] **Step 4:** `cargo test` -> PASS.
- [ ] **Step 5: Commit.**

### Task 6: Tauri komutları ve TS istemcisi

**Files:**
- Create: `src-tauri/src/komutlar.rs`, `src/lib/depo.ts`, `src/lib/depo.test.ts`
- Modify: `src-tauri/src/lib.rs` (`Mutex<Depo>` durumu `veri_klasoru()/hizlitest.db` ile açılır, komut kaydı)

**Interfaces:**
- Consumes: Task 5'in `Depo` yöntemleri.
- Produces: TS fonksiyonları, komut adlarıyla birebir: `dersListele()`, `dersEkle(ad)`, `konuListele(dersId)`, `konuEkle(dersId, ad)`, `soruListele(dersId, sikSayisi?)`, `soruKaydet(girdi): Promise<number>`, `soruSil(id)`, `sinavKaydet(girdi): Promise<number>`, `sinavListele()`, `sinavGetir(id)`, `ayarGetir()`, `ayarKaydet(k)`. Hatalar `Error` olarak, Rust'ın Türkçe iletisiyle fırlatılır.

- [ ] **Step 1: Test:** `@tauri-apps/api/mocks` `mockIPC` ile `soruKaydet` doğru komut adını (`soru_kaydet`) ve `{ girdi }` yükünü gönderir; Rust hatası `"Her soruda tam olarak bir doğru şık olmalı."` iletisiyle `Error` olur.
- [ ] **Step 2:** FAIL. **Step 3:** komutlar `Depo` yöntemlerini çağıran tek satırlık sarmalayıcılar; `DepoHata` `Display` iletileri Türkçe. **Step 4:** `npm test`, `cargo test` PASS.
- [ ] **Step 5: Commit.**

### Task 7: Basım HTML'i (kapak, sorular, cevap anahtarı) ve gerçek PDF

**Files:**
- Create: `src/lib/guvenli-html.ts`, `src/lib/yazi-tipi.ts`, `src/lib/kitapcik-html.ts`, `src/lib/dosya-adi.ts`, testleri
- Modify: `package.json` (`dompurify`, `@fontsource/noto-sans`)

**Interfaces:**
- Consumes: `Kitapcik`, `EvrakSoru`, `KapakAlanlari`, `grupYonergesi` (Task 4); `pdfOlarakKaydet` (Task 2).
- Produces: `guvenliHtml(html: string): string` (izinli: `p br strong b em i u sub sup table thead tbody tr td th img ul ol li span`, `img src` yalnız `data:image/`); `fontFaceCss(): string`; `kitapcikHtml(s: SinavGirdi, dersAd: string, k: Kitapcik): string`; `cevapAnahtariHtml(s: SinavGirdi, dersAd: string, kitapciklar: Kitapcik[]): string` (`SinavKaydi` da `SinavGirdi` olarak geçer); `guvenliDosyaAdi(ad: string): string`.

- [ ] **Step 1: Testler** (jsdom; sentetik sınav, 12 soru, biri grup, biri resimli):

```ts
it("kapakta kitapçık türü ve yönergede şık sayısı", () => { /* "KİTAPÇIK TÜRÜ: B", "Her sorunun 5 seçeneği" */ });
it("sorular 1..n numaralı, şıklar A-E", () => {});
it("grup yönergesi kitapçıktaki gerçek numaralarla", () => { /* blok 4. sıradaysa "4-6. soruları" */ });
it("biçim korunur", () => { /* <strong>, <u>, <em>, <sub>, <sup> ve "α" çıktıda */ });
it("betik ve dış kaynak temizlenir", () => {
  const h = guvenliHtml('<p onclick="x()">a<script>1</script><img src="https://x/y.png"><img src="data:image/png;base64,AA=="></p>');
  expect(h).not.toMatch(/script|onclick|https:/); expect(h).toContain("data:image/png");
});
it("resimler sayfaya sığacak şekilde sınırlanır", () => { /* CSS'te img { max-width:100%; max-height: 120mm } */ });
it("soru bölünmez", () => { /* CSS'te .soru { break-inside: avoid } */ });
it("gömülü yazı tipi greek alt kümesini içerir", () => expect(fontFaceCss()).toMatch(/U\+0370-03FF/));
it("cevap anahtarı her kitapçık için ayrı tablo", () => {});
it("guvenliDosyaAdi", () => {
  expect(guvenliDosyaAdi('Anatomi / Ara: "Vize"?')).toBe("Anatomi - Ara - Vize");
  expect(guvenliDosyaAdi("Fizyoloji Ödev")).toBe("Fizyoloji Ödev");
});
```

- [ ] **Step 2:** FAIL. **Step 3: Uygula.** Tek HTML belgesi: `<style>` içinde `fontFaceCss()`, `@page { size: A4; margin: 15mm }`, kapak tam sayfa ve ardından `page-break-after`, soru alanı 2 sütun (`column-count: 2`, `column-gap: 8mm`), `.soru { break-inside: avoid }`. Yazı tipi dosyaları Vite `?inline` ile data URL olarak alınır. Kapak düzeni: üst satırlar ortalı, ders adı, sınav adı, tarih, süre, büyük "KİTAPÇIK TÜRÜ: X" kutusu, "Adı Soyadı / Öğrenci No / İmza" tablosu, numaralı yönergeler (`{N}` = `sikSayisi`, `{S}` = `sureDakika`). **Step 4:** PASS.
- [ ] **Step 5: Gerçek PDF:** Task 2'nin geliştirme düğmesi artık `kitapcikHtml` çıktısını basar; Task 2 Step 5'teki görsel denetim bu çıktıyla tekrarlanır.
- [ ] **Step 6: Commit.**

### Task 8: Rastgele doldurma

**Files:**
- Create: `src/lib/rastgele-doldur.ts`, `src/lib/rastgele-doldur.test.ts`

**Interfaces:**
- Consumes: `Soru` (Task 4 tipleri).
- Produces: `rastgeleDoldur(havuz: Soru[], seciliIdler: number[], istekler: { konuId: number | null; adet: number }[], secenek: { haricSonN: number }, rastgele?: () => number): number[]` (önceki seçimi korur, ekler, sırayı korur); `class YetersizSoruHatasi extends Error { konuId: number | null; istenen: number; uygun: number }`.

- [ ] **Step 1: Testler:**

```ts
it("istenen sayıda, seçili olmayanlardan ekler", () => {});
it("son N sınavda kullanılanları atlar", () => { /* sonKullanimSirasi 1,2 olanlar haricSonN=2'de seçilmez, 3 olan seçilebilir */ });
it("haricSonN=0 hepsini kullanır", () => {});
it("grup bütün olarak alınır ya da hiç alınmaz", () => { /* 3'lük grup + istenen 2 -> grup alınmaz */ });
it("yetersiz soruda YetersizSoruHatasi", () => {
  expect(() => rastgeleDoldur(havuz5, [], [{ konuId: 1, adet: 9 }], { haricSonN: 0 }))
    .toThrowError(expect.objectContaining({ istenen: 9, uygun: 5 }));
});
```

- [ ] **Step 2:** FAIL. **Step 3:** konu başına uygun birimler (grupsuz soru = 1, grup = üye sayısı) karıştırılır, kalan adede sığanlar açgözlü alınır; tam adede ulaşılamazsa hata. **Step 4:** PASS. **Step 5: Commit.**

### Task 9: Ekranlar: havuz ve soru düzenleme

**Files:**
- Create: `src/bilesenler/ZenginMetin.tsx`, `src/ekranlar/Havuz.tsx`, `src/ekranlar/SoruDuzenle.tsx`, `src/ekranlar/SoruDuzenle.test.tsx`
- Modify: `src/App.tsx` (sekmeler)

**Interfaces:**
- Consumes: `depo.ts` (Task 6), `guvenliHtml` (Task 7).
- Produces: kullanıcıya görünen havuz.

- [ ] **Step 1: Test** (Testing Library, `depo.ts` taklit): şık sayısı 5 seçiliyken 5 şık alanı görünür, 4'e geçince 4; doğru şık seçilmeden "Kaydet" pasif ve "Doğru şıkkı işaretleyin" iletisi görünür; kaydette `soruKaydet` `siklariKaristirma`, `konuId`, `secenekler[i].dogru` ile çağrılır.
- [ ] **Step 2:** FAIL. **Step 3: Uygula.** `ZenginMetin`: TipTap StarterKit + Underline + Subscript + Superscript + Image (`allowBase64`) + Table; araç çubuğunda K, A (altı çizili), İ, x₂, x², tablo; yapıştırılan resim data URL olur. Havuz: ders seç/ekle, konu süz, arama (kök metninde), soru kartı (biçimli önizleme, son kullanıldığı sınav sırası), düzenle, sil (onay sorusuyla). **Step 4:** PASS; `npm run tauri dev` ile elle: ders ekle, biçimli + resimli soru ekle, kapat-aç, soru duruyor.
- [ ] **Step 5: Commit.**

### Task 10: Ekranlar: sınav hazırla, sınavlarım, ayarlar (uçtan uca)

**Files:**
- Create: `src/ekranlar/SinavHazirla.tsx`, `src/ekranlar/Sinavlarim.tsx`, `src/ekranlar/Ayarlar.tsx`, `src/ekranlar/SinavHazirla.test.tsx`

**Interfaces:**
- Consumes: `kitapciklariDerle`, `rastgeleDoldur`, `YetersizSoruHatasi`, `kitapcikHtml`, `cevapAnahtariHtml`, `guvenliDosyaAdi`, `pdfOlarakKaydet`, `depo.ts`.

- [ ] **Step 1: Test** (taklit depo): şık sayısı 4 seçilince yalnız 4 şıklı sorular listelenir; "Rastgele doldur" `YetersizSoruHatasi`'nda "Konu X: 9 soru istendi, uygun 5 soru var" iletisi görünür; "Kitapçıkları oluştur" `sinavKaydet`'i `kitapciklar.length` = seçili kitapçık sayısı ve `sorular[i].kokHtml` = havuzdaki içerikle çağırır; soru seçilmeden düğme pasif.
- [ ] **Step 2:** FAIL. **Step 3: Uygula.** Sınav Hazırla: ders, şık sayısı (varsayılan 5), soru listesi (işaretle), konu bazında rastgele doldurma (hariç son N, varsayılan 2), kitapçık sayısı (1-5, varsayılan 4), kapak alanları (ayarlardan önceden dolu), "Kitapçıkları oluştur" -> `kitapciklariDerle` -> `sinavKaydet` -> her kitapçık ve cevap anahtarı için `pdfOlarakKaydet` (önerilen ad `guvenliDosyaAdi(`${ders} ${sinav} Kitapçık ${harf}`)`). Sınavlarım: liste, "PDF'leri yeniden üret" (`sinavGetir` kaydından, karıştırma yeniden yapılmaz). Ayarlar: üst satırlar ve yönerge varsayılanları. **Step 4:** PASS.
- [ ] **Step 5: Uçtan uca elle doğrulama:** sentetik 30 soruluk "Anatomi" havuzu, 20 soruluk sınav, 4 kitapçık; PDF'ler açılır; B kitapçığının anahtarı elle 3 soruda kontrol edilir; bir soru havuzda düzeltilip sınav "yeniden üret" ile basılır, PDF değişmemiştir. Ekran görüntüleri kullanıcıya gösterilir.
- [ ] **Step 6: Commit + push**, CI yeşil.
