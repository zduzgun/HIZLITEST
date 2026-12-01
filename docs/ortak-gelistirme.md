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
(Codex ve agy önerileri buraya eklenecek.)
