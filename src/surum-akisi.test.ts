// Açık kaynak lisansı, SignPath politika belgeleri ve sürüm iş akışı sözleşmeleri.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const oku = (yol: string) => readFileSync(`${process.cwd()}/${yol}`, "utf8");

describe("SignPath ve açık kaynak belgeleri", () => {
  it("MIT lisansı root ve paket dosyalarında tutarlıdır", () => {
    expect(oku("LICENSE")).toContain("MIT License");
    expect(oku("LICENSE")).toContain("Zekeriya Düzgün");
    expect(JSON.parse(oku("package.json")).license).toBe("MIT");
    expect(JSON.parse(oku("package-lock.json")).packages[""].license).toBe("MIT");
    expect(oku("src-tauri/Cargo.toml")).toMatch(/^license\s*=\s*"MIT"/m);
  });

  it("CODE_SIGNING_POLICY.md zorunlu SignPath atfı ve gizlilik cümlesini içerir", () => {
    const metin = oku("CODE_SIGNING_POLICY.md");
    expect(metin).toContain("Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).");
    expect(metin).toContain("This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.");
    expect(metin).toContain("@zduzgun");
  });

  it("güvenlik, README, başvuru rehberi ve artifact yapılandırması hazırdır", () => {
    const guvenlik = oku("SECURITY.md");
    expect(guvenlik).toContain("Security Advisories");
    expect(guvenlik).toContain("https://github.com/zduzgun/HIZLITEST");

    const readme = oku("README.md");
    expect(readme).toContain("CODE_SIGNING_POLICY.md");
    expect(readme).toContain("LICENSE");
    expect(readme).toContain("SignPath Foundation");

    const rehber = oku("docs/SIGNPATH-BASVURU.md");
    expect(rehber).toContain("SIGNPATH_API_TOKEN");
    expect(rehber).toContain("SIGNPATH_ORGANIZATION_ID");

    const xml = oku(".signpath/artifact-configuration.xml");
    expect(xml).toContain("<zip-file>");
    expect(xml).toContain("<authenticode-sign />");
  });

  it("surum.yml hem uygulama exe'sini hem kurulumu SignPath ile imzalar ve anahtarsız da çalışır", () => {
    const yml = oku(".github/workflows/surum.yml");
    expect(yml).toContain("npm run tauri build -- --no-bundle");
    expect(yml).toContain("npm run tauri bundle -- --bundles nsis --no-binary-patching");
    expect(yml).toContain("signpath/github-action-submit-signing-request@v3");
    expect(yml).toContain("Get-AuthenticodeSignature");
    expect(yml).toContain("steps.imza.outputs.aktif == 'true'");
    expect(yml).toContain("msix-paket.ps1");
    expect(yml).toContain("MSIX_PACKAGE_NAME");
  });

  it("Microsoft Store MSIX bildirimi ve rehberi tüm zorunlu alanlara sahiptir", () => {
    const manifest = oku("msix/AppxManifest.xml");
    expect(manifest).toContain('EntryPoint="Windows.FullTrustApplication"');
    expect(manifest).toContain('<rescap:Capability Name="runFullTrust" />');
    expect(manifest.indexOf("<Applications>")).toBeLessThan(manifest.indexOf("<Capabilities>"));

    const logolar = ["StoreLogo.png", "Square44x44Logo.png", "Square71x71Logo.png", "Square150x150Logo.png"];
    for (const logo of logolar) {
      expect(manifest).toContain(`Assets\\${logo}`);
      expect(readFileSync(`${process.cwd()}/src-tauri/icons/${logo}`).byteLength).toBeGreaterThan(0);
    }

    const store = oku("docs/MICROSOFT-STORE.md");
    expect(store).toContain("storedeveloper.microsoft.com");
    expect(store).toContain("runFullTrust");
    expect(store).toContain("msix-paket.ps1");
  });
});
