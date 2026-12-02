# Kod İmzalama Politikası / Code Signing Policy

Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## Ekip Rolleri / Team Roles

- **Committers and Reviewers:** Zekeriya Düzgün (@zduzgun)
- **Approvers:** Zekeriya Düzgün (@zduzgun)

## Derleme ve İmzalama Süreci / Build and Signing Process

- Türkçe: İmzalı ikili dosyalar (`HIZLITEST.exe` ve `HIZLITEST_<surum>_x64-setup.exe`) yalnızca `main` dalındaki sürüm etiketlerinden (`v*`) tetiklenen GitHub Actions iş akışı (`.github/workflows/surum.yml`) tarafından derlenir ve SignPath'e gönderilir. Yerel bilgisayarda derlenen ikili dosyalar hiçbir zaman SignPath'e gönderilmez.
- English: Signed binaries (`HIZLITEST.exe` and `HIZLITEST_<version>_x64-setup.exe`) are built and submitted to SignPath exclusively by the GitHub Actions workflow (`.github/workflows/surum.yml`) triggered from release tags (`v*`) on the `main` branch. Locally built binaries are never submitted to SignPath.

## Gizlilik Politikası / Privacy Policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

- Türkçe: HIZLITEST tamamen çevrimdışı çalışır. Uygulama düzeyindeki sıkı İçerik Güvenliği Politikası (CSP) dış ağ bağlantılarını devre dışı bırakır; uygulamada telemetri, kullanım analizi, bulut eşitleme, uzaktan güncelleme sunucusu veya kullanıcı hesabı yoktur. Sorular, sınav kitapçıkları, ayarlar ve yedekler yalnızca kullanıcının kendi bilgisayarında yerel SQLite veritabanında ve kullanıcının seçtiği dosyalarda saklanır.
- English: HIZLITEST runs strictly offline. Its strict Content Security Policy (CSP) disables outbound network connections; the application contains no telemetry, analytics, cloud synchronization, remote update checks, or user accounts. Question banks, generated exam booklets, settings, and backups remain exclusively on the user's local computer in a local SQLite database and user-chosen export files.
