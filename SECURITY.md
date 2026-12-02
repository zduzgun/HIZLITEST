# Güvenlik Politikası / Security Policy

## Desteklenen Sürümler / Supported Versions

| Sürüm / Version | Durum / Status |
| --- | --- |
| `0.2.x` | Destekleniyor / Supported |
| `< 0.2.0` | Desteklenmiyor / Unsupported |

## Güvenlik Açığı Bildirimi / Reporting a Vulnerability

- Türkçe: HIZLITEST içinde bir güvenlik açığı tespit ederseniz, herkesin görebileceği issue açmak yerine https://github.com/zduzgun/HIZLITEST deposundaki **GitHub Security Advisories** ("Report a vulnerability") üzerinden gizli bildirim gönderin. En kısa sürede incelenip yanıt verilecektir.
- English: If you discover a security vulnerability in HIZLITEST, please report it privately via **GitHub Security Advisories** ("Report a vulnerability") at https://github.com/zduzgun/HIZLITEST instead of opening a public issue. Reports will be reviewed promptly.

## Mimari Güvenlik Özeti / Security Architecture Notes

- **Çevrimdışı ve ağsız çalışma / Strict offline execution:** Tauri yapılandırmasındaki İçerik Güvenliği Politikası (CSP) dış ağ isteklerini (`connect-src ipc: http://ipc.localhost`) engeller.
- **HTML arındırma / HTML sanitization:** Zengin metin ve Word içeriği ekrana ve kitapçık çıktısına verilmeden önce `DOMPurify` ile temizlenir.
- **Yerel veri depolama / Local data storage:** Veriler kullanıcının bilgisayarındaki yerel SQLite veritabanında (`rusqlite`) tutulur; hiçbir veri dış sunuculara aktarılmaz.
