# HIZLITEST Microsoft Store (.msix) paketi: 'tauri build --no-bundle' çıktısından Store yüklemesine hazır MSIX üretir.
# Kullanım: .\scripts\msix-paket.ps1 [-Surum 0.2.0] [-PaketAdi "..."] [-Yayimci "CN=..."] [-YayimciGorunenAd "..."]
param(
    [string]$Surum,
    [string]$PaketAdi = "ZekeriyaDuzgun.HIZLITEST",
    [string]$Yayimci = "CN=Zekeriya Duzgun",
    [string]$YayimciGorunenAd = "Zekeriya Düzgün"
)
$ErrorActionPreference = "Stop"

$kok = Split-Path -Parent $PSScriptRoot
if (-not $Surum) {
    $Surum = (Get-Content (Join-Path $kok "src-tauri\tauri.conf.json") -Raw -Encoding UTF8 | ConvertFrom-Json).version
}

if ($Surum -match '^\d+\.\d+\.\d+$') {
    $msixSurum = "$Surum.0"
} elseif ($Surum -match '^\d+\.\d+\.\d+\.\d+$') {
    $msixSurum = $Surum
} else {
    throw "Geçersiz sürüm biçimi: $Surum (beklenen: 0.2.0 veya 0.2.0.0)"
}

$exe = Join-Path $kok "src-tauri\target\release\hizlitest.exe"
if (-not (Test-Path $exe)) {
    throw "Önce 'npm run tauri build -- --no-bundle' çalıştırın; bulunamadı: $exe"
}

$cmd = Get-Command makeappx.exe -ErrorAction SilentlyContinue
$makeappx = if ($cmd) {
    $cmd.Source
} else {
    Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending |
        Select-Object -First 1 -ExpandProperty FullName
}
if (-not $makeappx -or -not (Test-Path $makeappx)) {
    throw "Windows SDK 'makeappx.exe' bulunamadı. MSIX paketi oluşturmak için Windows 10/11 SDK kurulu olmalıdır."
}

$cikti = Join-Path $kok "dist-paket"
$hazirlik = Join-Path $cikti "msix-hazirlik"
$varliklar = Join-Path $hazirlik "Assets"
New-Item -ItemType Directory -Force $cikti | Out-Null
if (Test-Path $hazirlik) { Remove-Item -Recurse -Force $hazirlik }
New-Item -ItemType Directory -Force $varliklar | Out-Null

# Store paketinde tasinabilir.txt konmaz; veriler Windows tarafindan sanallastirilan %APPDATA%\HIZLITEST altinda kalir.
Copy-Item $exe (Join-Path $hazirlik "HIZLITEST.exe") -Force

$simgeler = Join-Path $kok "src-tauri\icons"
foreach ($dosya in @(
    "StoreLogo.png",
    "Square44x44Logo.png",
    "Square71x71Logo.png",
    "Square150x150Logo.png"
)) {
    $kaynak = Join-Path $simgeler $dosya
    if (-not (Test-Path $kaynak)) { throw "MSIX simgesi bulunamadı: $kaynak" }
    Copy-Item $kaynak (Join-Path $varliklar $dosya) -Force
}

$sablon = Get-Content (Join-Path $kok "msix\AppxManifest.xml") -Raw -Encoding UTF8
$manifest = $sablon.
    Replace("__PACKAGE_NAME__", [System.Security.SecurityElement]::Escape($PaketAdi)).
    Replace("__PUBLISHER__", [System.Security.SecurityElement]::Escape($Yayimci)).
    Replace("__VERSION__", [System.Security.SecurityElement]::Escape($msixSurum)).
    Replace("__PUBLISHER_DISPLAY_NAME__", [System.Security.SecurityElement]::Escape($YayimciGorunenAd))

$utf8BomYok = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $hazirlik "AppxManifest.xml"), $manifest, $utf8BomYok)

$msixYol = Join-Path $cikti "HIZLITEST-$Surum-x64.msix"
if (Test-Path $msixYol) { Remove-Item -Force $msixYol }

& $makeappx pack /d $hazirlik /p $msixYol /o | Out-Host
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $msixYol)) {
    throw "MakeAppx MSIX paketi oluşturamadı (çıkış kodu: $LASTEXITCODE)."
}

Write-Output $msixYol
