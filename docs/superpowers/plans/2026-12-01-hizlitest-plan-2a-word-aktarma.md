# HIZLITEST Plan 2a: Word aktarma ve Word havuzu

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoca bir ya da birden çok Word dosyasını (ya da yapıştırdığı metni) bırakır; program içindeki hazır çoktan seçmeli soruları otomatik ayrıştırır, dosya bazında önizler, anahtar yoksa doğru cevabı A yapar; hoca onaylayınca sorular (ve isteğe bağlı ortak metin grupları) havuza eklenir.

**Architecture:** MediCalender'ın gerçek dosyalarla sınanmış ayrıştırıcısı `src/lib/aktarim/` altına kopyalanır ve iki noktada uyarlanır (4 şık, ortak metin grubu). Word dosyası tarayıcı tarafında mammoth ile HTML'e çevrilir; EMF/WMF resimler Rust'taki `emf_png` ile PNG'ye çevrilir (dış servis yok). Toplu kayıt ve grup oluşturma Rust'ta tek işlemde yapılır.

**Tech Stack:** Plan 1 yığını + mammoth, jszip, fflate (yalnız test).

**Spec:** `docs/superpowers/specs/2026-12-01-hizlitest-v1-design.md` (özellikle 7.4, 7.5, 7.7)

**Kapsam dışı (Plan 2b):** yedekleme/geri yükleme, NSIS + taşınabilir dağıtım. **Kapsam dışı (kullanıcı kararı, 01.12.2026):** ders notundan soru üretimi; yalnız belgede yazılı sorular çıkarılır.

## Global Constraints

- Plan 1'in bütün Global Constraints maddeleri geçerli (ağ yok, Türkçe arayüz, em dash yok, KVKK sentetik test verisi, tek doğru şık, 4 ya da 5 şık).
- Anahtar algılanmazsa doğru cevap A olur ve önizlemede "Doğru şık algılanmadı, varsayılan A" uyarısı görünür; anahtar algılanırsa o kullanılır.
- Word dosyasının kendisi saklanmaz; yalnız onaylanan sorular havuza yazılır.
- Bir dosya okunamazsa diğerleri etkilenmez; hata o dosyanın adıyla gösterilir.
- Dosya sınırları MediCalender'dan aynen: .docx en çok 10 MB, açılmış toplam 64 MB, XML 8 MB, en çok 4096 parça.
- Taşınan kod kopyadır; MediCalender deposuna dokunulmaz.

## Review Focus

1. Aynı anda bırakılan dosyalardan biri bozuksa ya da Word değilse diğerleri yine işlenir (Task 5: `bozuk dosya diğerlerini durdurmaz`).
2. Aynı dosya iki kez bırakılırsa sorular iki kez listelenmez (Task 6: `aynı dosya ikinci kez eklenmez`).
3. EMF/WMF çevrilemezse soru sessizce resimsiz kalmaz, aktarım engeliyle işaretlenir (Task 5: `EMF çevrilemezse engel`).
4. Anahtar soru sayısından kısa ya da uzunsa eksik kalan sorular varsayılan A uyarısını taşır (Task 2: `kısmi anahtar`).
5. Önizlemede düzeltilen doğru şık, kayıtta kullanılan şıktır (Task 6: `önizlemede seçilen doğru şık kaydedilir`).

---

## Dosya yapısı

```
src/lib/aktarim/
  soru-parse.ts, soru-parse-html.ts, soru-belge-yapisi.ts, soru-aday-tanima.ts,
  soru-belge-sinirlari.ts, soru-simge.ts, docx-soru-hazirlik.ts, docx-sutun-duzeni.ts,
  upload-security.ts, soru-aktarim-onizleme.ts      (MediCalender'dan kopya, uyarlanmış)
  test-docx-fixture.ts                               (sentetik Word üretici, yalnız test)
  dosya-oku.ts                                       (yeni: dosya -> önizleme)
  kayda-cevir.ts                                     (yeni: önizleme -> SoruGirdi / grup)
  *.test.ts                                          (MediCalender testleri Vitest'e çevrilmiş + yeni)
src/ekranlar/AktarmaPaneli.tsx (+ test)
src/ekranlar/Havuz.tsx (grup yap / çöz, aktarma düğmesi)
src-tauri/src/depo/grup.rs, komutlar (toplu kayıt, grup, resim çevirme)
```

## Ortak tipler (yeni)

```ts
// src/lib/aktarim/soru-aktarim-onizleme.ts (uyarlanmış)
export interface OnizSoru {
  no: number; kok: string; kokHtml: string | null; gorselSayisi: number; tabloVar: boolean;
  secenekler: string[];               // düz metin şıklar (MediCalender ile aynı)
  dogruIndex: number | null;
  dogruKaynak: "varsayilan" | "anahtar" | "kullanici" | null;
  uyari?: string; aktarimEngelleri: string[]; bicimNotlari: string[];
  ortak?: { ilk: number; son: number; html: string };   // yeni: ortak metin aralığı
  ortaksizKokHtml?: string;                             // yeni: ortak metin çıkarılmış kök
}
// src/lib/aktarim/dosya-oku.ts
export type DosyaOkumaSonucu =
  | { ad: string; ok: true; sorular: OnizSoru[]; uyarilar: string[] }
  | { ad: string; ok: false; hata: string };
export type ResimCevirici = (veri: Uint8Array) => Promise<string>; // data:image/png;base64,...
```

Rust:

```rust
pub fn soru_toplu_kaydet(&self, girdiler: &[SoruGirdi]) -> Sonuc<Vec<i64>>   // tek işlem
pub fn grup_olustur(&self, ders_id: i64, ortak_html: &str, soru_idler: &[i64]) -> Sonuc<i64>
pub fn grup_coz(&self, grup_id: i64) -> Sonuc<()>
// komut: resim_png_yap(veri: Vec<u8>) -> Result<String, String>  (data URI, emf::emf_png, azami 3000)
```

---

### Task 1: Ayrıştırıcıyı taşı, testleri Vitest'e çevir

**Files:** Create `src/lib/aktarim/*` (yukarıdaki kopyalar), `*.test.ts` (MediCalender `soru-parse-html-structure`, `docx-soru-hazirlik`, `docx-sutun-duzeni`, `soru-aktarim-onizleme` testleri). Modify `package.json` (`mammoth`, `jszip`; dev: `fflate`).

**Interfaces:** Produces `soruAyristirHtml`, `soruAyristir`, `docDosyasiniCoz`, `docxSoruNumaralariniKoru`, `validateDocxFile`, `onizSoruYap`, `aktarilabilirSoru`, `dogruSeciminiUygula`.

- [ ] **Step 1:** Modülleri ve test dosyalarını kopyala. Uyarlamalar: `@/lib/...` yolları göreli; `soru-aktarim-onizleme.ts`'ten `UcepKod`/`ucepler` çıkarılır; `upload-security.ts`'ten optik/resim olmayan kısımlar kalabilir (dokunma, kullanılmayan dışa aktarım zararsız).
- [ ] **Step 2:** Testleri Vitest'e çevir: `node:test`'in `test` ve `after` yerine Vitest `test` ve `afterAll`; `node:assert/strict` aynen kalır; kaynak dosya okuyan yapısal test (MediCalender'a özgü) yeni yola göre güncellenir ya da çıkarılır (ledger'a yaz).
- [ ] **Step 3:** `npx vitest run src/lib/aktarim` -> taşınan bütün testler PASS (sayı ledger'a). Kırmızı çıkan her test ya bir taşıma hatasıdır (düzelt) ya MediCalender'a özgüdür (gerekçesiyle çıkar, ledger).
- [ ] **Step 4:** `npx tsc --noEmit` temiz. Commit.

### Task 2: 4 şık desteği ve kısmi anahtar

**Files:** Modify `soru-parse-html.ts` (`bitir`), `soru-parse.ts` (düz metin `bitir`), `soru-aktarim-onizleme.ts` (`onizSoruYap`, `aktarilabilirSoru`). Test: `src/lib/aktarim/dort-sik.test.ts`.

- [ ] **Step 1: Testler:**

```ts
it("4 şıklı soru engelsiz ve aktarılabilir", () => { /* "1. Kök\nA) a\nB) b\nC) c\nD) d" + anahtar "1-C" -> secenekler 4, dogruIndex 2, aktarilabilir */ });
it("4 şıklı anahtarsız soru varsayılan A", () => { /* dogruIndex 0, dogruKaynak varsayilan, uyarı */ });
it("3 ya da 6 şık engel", () => { /* aktarimEngelleri "3 şık bulundu (4 ya da 5 olmalı)." */ });
it("kısmi anahtar", () => { /* 3 soru, anahtar yalnız 1-B: 1 anahtar, 2 ve 3 varsayılan A */ });
it("HTML yolunda da 4 şık", () => { /* soruAyristirHtml("<p>1. Kök</p><p>A) a</p>...<p>D) d</p>") */ });
```

- [ ] **Step 2:** FAIL. **Step 3:** şık sayısı kuralı `4 ya da 5`; ileti "N şık bulundu (4 ya da 5 olmalı)."; varsayılan A koşulu `secenekler.length` 4 ya da 5. **Step 4:** Task 1 testleri dahil PASS. Commit.

### Task 3: Ortak metin grubu bilgisi

**Files:** Modify `soru-parse-html.ts` (`Birikim`, ortak bağlama, `bitir`, `HtmlSoru`), `soru-aktarim-onizleme.ts`. Test: `src/lib/aktarim/ortak-metin.test.ts`.

- [ ] **Step 1: Test:** `<p>5-7. soruları aşağıdaki metne göre yanıtlayınız.</p><p>Vaka metni</p>` + 3 soru -> her soruda `ortak = { ilk: 5, son: 7, html }` (html "Vaka metni"ni içerir, "soruları aşağıdaki" yönerge satırını içermez), `ortaksizKokHtml` vaka metnini içermez; `kokHtml` (geriye uyum) vaka metnini içerir; ortak metinsiz soruda iki alan da `undefined`.
- [ ] **Step 2:** FAIL. **Step 3:** ortak bağlanırken kaç parçanın ortak olduğu `Birikim`'de tutulur; `bitir` ortak html'i (yönerge satırı hariç) ve ortaksız kökü üretir. **Step 4:** PASS + Task 1/2 testleri. Commit.

### Task 4: Rust: toplu kayıt, grup, resim çevirme komutu

**Files:** Create `src-tauri/src/depo/grup.rs`; Modify `depo/soru.rs` (toplu kayıt), `depo/testler.rs`, `komutlar.rs`, `lib.rs`, `src/lib/depo.ts`.

- [ ] **Step 1: Testler:**

```rust
#[test] fn toplu_kayit_hepsi_ya_da_hicbiri() { /* 3 girdi, 2.si 2 doğru şıklı -> Err, havuz boş; geçerli 3 -> 3 id */ }
#[test] fn grup_olustur_sirayi_ve_ortak_metni_yazar() { /* soru_listele: grup_id ortak, grup_sira 0,1,2 verilen sırada, grup_ortak_html dolu */ }
#[test] fn grup_baska_dersin_sorusunu_kabul_etmez() { /* Err(GecersizGrup) */ }
#[test] fn grup_coz_sorulari_serbest_birakir() { /* grup_id ve grup_sira NULL, soru_grubu silinir */ }
#[test] fn grup_en_az_iki_soru() { /* 1 soru -> Err */ }
```
ve komut testi: `resim_png_yap` sentetik EMF baytlarıyla `data:image/png;base64,` ile başlayan metin döndürür, bozuk girdide Türkçe hata.

- [ ] **Step 2:** FAIL. **Step 3:** tek işlem (transaction); `DepoHata::GecersizGrup(String)`; TS: `sorulariTopluKaydet(girdiler): Promise<number[]>`, `grupOlustur(dersId, ortakHtml, soruIdler): Promise<number>`, `grupCoz(grupId)`, `resimPngYap(veri: Uint8Array): Promise<string>` (Tauri'ye `Array.from(veri)` olarak). **Step 4:** `cargo test`, `npm test` PASS. Commit.

### Task 5: Dosya okuma hattı

**Files:** Create `src/lib/aktarim/dosya-oku.ts`, `kayda-cevir.ts`, testleri.

**Interfaces:** `wordDosyasiniOku(dosya: File, resimCevir: ResimCevirici): Promise<DosyaOkumaSonucu>`; `metniOku(ad: string, metin: string): DosyaOkumaSonucu`; `htmliOku(ad: string, html: string): DosyaOkumaSonucu`; `onizdenSoruGirdisi(s: OnizSoru, dersId: number, konuId: number | null, grupsuz: boolean): SoruGirdi` (şıklar `<p>kaçışlı metin</p>`; kök `grupsuz ? kokHtml : ortaksizKokHtml` ya da düz kökten `kokMetniniHtmlYap`).

- [ ] **Step 1: Testler** (sentetik `numberedDocx` dosyaları):

```ts
it(".docx: sorular, anahtar ve varsayılan A", async () => {});
it(".txt ve yapıştırılan HTML aynı ayrıştırıcıdan geçer", () => {});
it("bozuk dosya diğerlerini durdurmaz", async () => { /* Promise.all ile [geçerli, bozuk] -> ok:true, ok:false + ad */ });
it("Word olmayan uzantı reddedilir", async () => {});
it("EMF resmi çeviriciden geçer", async () => { /* image/x-emf içeren docx, sahte çevirici data:image/png döndürür, kokHtml onu içerir */ });
it("EMF çevrilemezse engel", async () => { /* çevirici reddeder -> ilgili soru aktarimEngelleri "görsel" içerir */ });
it("onizdenSoruGirdisi şıkları kaçışlar, doğru şıkkı taşır", () => {});
```

- [ ] **Step 2:** FAIL. **Step 3:** MediCalender `soru-ice-aktar.tsx` 118-180 akışı: `validateDocxFile` -> `docxSoruNumaralariniKoru` -> `mammoth.convertToHtml({ arrayBuffer }, { styleMap: ["u => u"], convertImage })`; `convertImage` EMF/WMF için `resimCevir`, hata olursa `__EMF_HATA__` yer tutucusu (ayrıştırıcının desteklenmeyen görsel engeli bunu yakalar; test ile doğrula), diğer resimler data URI. `.doc` -> `docDosyasiniCoz` -> `htmliOku`. **Step 4:** PASS. Commit.

### Task 6: Aktarma paneli (Word havuzu)

**Files:** Create `src/ekranlar/AktarmaPaneli.tsx` (+ test).

**Interfaces:** `AktarmaPaneli({ dersId, konular, onBitti(eklenen: number), onKapat })`; içte `wordDosyasiniOku`, `htmliOku`, `sorulariTopluKaydet`, `grupOlustur`, `resimPngYap`.

- [ ] **Step 1: Testler** (dosya-oku ve depo taklit):

```ts
it("birden çok dosya bırakılır, her biri kendi başlığıyla listelenir", async () => {});
it("aynı dosya ikinci kez eklenmez", async () => {});
it("okunamayan dosya hatası adıyla görünür, diğerleri listelenir", async () => {});
it("varsayılan A uyarısı ve anahtardan gelen doğru şık görünür", async () => {});
it("önizlemede seçilen doğru şık kaydedilir", async () => {});
it("engelli soru seçilemez, aktarılabilir sayısı düğmede yazar", async () => {});
it("ortak metinli sorular 'grup olarak sakla' ile grup olur", async () => { /* grupOlustur(dersId, ortakHtml, kaydedilen idler) */ });
it("yapıştırılan metin de ayrıştırılır", async () => {});
```

- [ ] **Step 2:** FAIL. **Step 3:** düzen: üstte "Word dosyası seç / bırak" alanı (`multiple`, `.docx,.doc,.txt`) ve "Metin yapıştır" (ZenginMetin + "Ayrıştır"); her dosya için başlık (ad, soru sayısı, uyarılar); her soru kartı: kök önizleme (`guvenliHtml`), şıklar ve doğru şık radyosu, uyarı/engel; konu seçici; "Seçili N soruyu havuza ekle". **Step 4:** PASS. Commit.

### Task 7: Havuz: aktarma, grup yap / çöz

**Files:** Modify `src/ekranlar/Havuz.tsx`, `Havuz.test.tsx`.

- [ ] **Step 1: Testler:** "Word'den aktar" düğmesi paneli açar, bitince liste yenilenir; "Grup yap" seçim kipinde iki ya da daha çok soru + ortak metin -> `grupOlustur`; grup üyesi kartında "Grup" rozeti ve "Grubu çöz" -> `grupCoz`; tek soruyla grup yapılamaz.
- [ ] **Step 2:** FAIL. **Step 3:** uygula. **Step 4:** PASS. Commit.

### Task 8: Tasarım belgesini güncelle ve gerçek dosyayla doğrula

- [ ] Tasarım 7.7: `.doc` artık destekleniyor (MediCalender ayrıştırıcısıyla, yalnız metin), EMF/WMF Rust'ta çevriliyor.
- [ ] Sentetik bir .docx (2 dosya: biri anahtarlı 5 şıklı, biri anahtarsız 4 şıklı + ortak metinli grup + PNG resim) `test-docx-fixture` ile üretilip uygulamada aktarılır (geliştirme deneme modu ya da kullanıcı elle). Görsel denetim kullanıcıya bırakılırsa ledger'a yazılır.
