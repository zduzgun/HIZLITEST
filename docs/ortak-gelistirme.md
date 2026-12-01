# Ortak geliştirme defteri

Claude Code, Codex ve Antigravity (agy) bu depoda birlikte çalışır. Kurallar: `AGENTS.md`.
Her iş için bir satır açılır; bitince sonuç yazılır. En yeni iş en üstte.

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

**agy**: (bekleniyor)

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

### Görev: agy aktarma planı refaktörü (Adım 2)
Bugün `src/ekranlar/AktarmaPaneli.tsx` içinde kayıt planı `useMemo` içinde kuruluyor (satır 102 civarı), grup indeksleri ise `kaydet` içinde ayrıca hesaplanıyor. Bu ikisi tek bir saf işlevde birleşsin. Davranış değişmeyecek.
1. Önce `src/lib/aktarim/kayit-plani.test.ts` yazılsın. İşlev: `kayitPlaniKur(kaynaklar)`. Her kaynağın biçimi: `{ sorular: OnizSoru[]; secili: boolean[]; grupSakla: Record<string, boolean> }`. Dönüş: `{ satirlar: { soru: OnizSoru; grupsuz: boolean }[]; gruplar: GrupTanimi[] }`. `GrupTanimi` `src/lib/depo.ts` içinde tanımlı. Testler şunları kapsasın:
   - aktarılamaz (eksik) sorular ve seçilmemiş sorular atlanır;
   - aynı ortak metin aralığından en az iki soru seçiliyse grup olur, tek soru seçiliyse grupsuz kaydedilir;
   - `grupSakla[aralik] === false` ise sorular grupsuz kaydedilir;
   - iki ayrı dosyada aynı aralık (ör. "1-2") varken gruplar birleşmez. Birinde tek soru seçili kalırsa o soru grupsuz olur, diğer dosyanınki grup olur;
   - grup `indeksler` değerleri `satirlar` dizisindeki konumları gösterir, elenen sorular indeksleri kaydırmaz.
2. Sonra `src/lib/aktarim/kayit-plani.ts` yazılsın ve `AktarmaPaneli.tsx` bunu kullansın. Kayıt çağrısı `sorulariTopluKaydet(satirlar.map(... onizdenSoruGirdisi(soru, dersId, konuId, grupsuz)), gruplar)` biçiminde olsun.
Kurallar:
- Yalnız bu üç dosyaya dokun: `src/lib/aktarim/kayit-plani.ts`, `src/lib/aktarim/kayit-plani.test.ts` ve `src/ekranlar/AktarmaPaneli.tsx`.
- Kabuk komutu çalıştırma; testleri Claude koşar. Commit yapma.
- Em dash kullanma; arayüz metinlerini değiştirme.

### Görev: Codex Rust refaktörü (Adım 2, yalnız `src-tauri/src/`)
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
