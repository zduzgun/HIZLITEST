# HIZLITEST taşınabilir paket: 'npm run tauri build' çıktısındaki exe'yi, taşınabilir işaret dosyasını
# ve kurulum yönergesini tek bir zip'te toplar. Kullanım: .\scripts\tasinabilir-paket.ps1 [-Surum 0.1.0]
param([string]$Surum)
$ErrorActionPreference = "Stop"

$kok = Split-Path -Parent $PSScriptRoot
if (-not $Surum) {
    $Surum = (Get-Content (Join-Path $kok "src-tauri\tauri.conf.json") -Raw -Encoding UTF8 | ConvertFrom-Json).version
}
$exe = Join-Path $kok "src-tauri\target\release\hizlitest.exe"
if (-not (Test-Path $exe)) { throw "Önce 'npm run tauri build' çalıştırın; bulunamadı: $exe" }

$cikti = Join-Path $kok "dist-paket"
$klasor = Join-Path $cikti "HIZLITEST"
New-Item -ItemType Directory -Force $cikti | Out-Null
if (Test-Path $klasor) { Remove-Item -Recurse -Force $klasor }
New-Item -ItemType Directory $klasor | Out-Null

Copy-Item $exe (Join-Path $klasor "HIZLITEST.exe")
# Bu dosya varken program veriyi %APPDATA% yerine yanındaki HIZLITEST-veri klasöründe tutar.
Set-Content -Path (Join-Path $klasor "tasinabilir.txt") -Encoding UTF8 -Value @(
    "Bu dosya HIZLITEST'in taşınabilir modda çalışmasını sağlar; silmeyin.",
    "Sorular ve sınavlar bu klasördeki HIZLITEST-veri klasöründe durur."
)
Copy-Item (Join-Path $kok "docs\KURULUM.md") (Join-Path $klasor "KURULUM.md")

$zip = Join-Path $cikti "HIZLITEST-tasinabilir-$Surum.zip"
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path $klasor -DestinationPath $zip
Write-Output $zip
