import { afterEach, describe, expect, it, vi } from "vitest";
import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";

const kaydetDiyalogu = vi.fn();
vi.mock("@tauri-apps/plugin-dialog", () => ({ save: (...a: unknown[]) => kaydetDiyalogu(...a) }));

import { pdfOlarakKaydet } from "./pdf";

afterEach(() => {
  clearMocks();
  kaydetDiyalogu.mockReset();
});

describe("pdfOlarakKaydet", () => {
  it("kullanıcı iptal ederse null döner ve yazdırmaz", async () => {
    kaydetDiyalogu.mockResolvedValue(null);
    const komutlar: string[] = [];
    mockIPC((k) => komutlar.push(k));
    await expect(pdfOlarakKaydet("<p>x</p>", "Anatomi Ara")).resolves.toBeNull();
    expect(komutlar).toEqual([]);
  });

  it("önerilen ada .pdf ekler, seçilen yola yazdırır", async () => {
    kaydetDiyalogu.mockResolvedValue("C:\Belgeler\Anatomi Ara.pdf");
    const cagrilar: [string, unknown][] = [];
    mockIPC((k, yuk) => {
      cagrilar.push([k, yuk]);
      return null;
    });
    await expect(pdfOlarakKaydet("<p>x</p>", "Anatomi Ara")).resolves.toBe("C:\Belgeler\Anatomi Ara.pdf");
    expect(kaydetDiyalogu).toHaveBeenCalledWith(
      expect.objectContaining({ defaultPath: "Anatomi Ara.pdf", filters: [{ name: "PDF", extensions: ["pdf"] }] }),
    );
    expect(cagrilar).toEqual([["html_pdf_yaz", { html: "<p>x</p>", hedef: "C:\Belgeler\Anatomi Ara.pdf" }]]);
  });
});
