import { describe, expect, it } from "vitest";
import { wordDosyasiniDogrula } from "./upload-security";

const DOC_MIME = "application/msword";
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

describe("wordDosyasiniDogrula", () => {
  it.each([
    ["doc", DOC_MIME, "Word (.doc) dosyası en fazla 10 MB olabilir."],
    ["docx", DOCX_MIME, "Word dosyası en fazla 10 MB olabilir."],
  ] as const)(".%s dosyası 10 MB sınırını bir bayt aşarsa reddeder", (uzanti, tur, hata) => {
    const dosya = new File([new Uint8Array(10 * 1024 * 1024 + 1)], `sentetik.${uzanti}`, { type: tur });

    expect(wordDosyasiniDogrula(dosya, uzanti)).toEqual({ ok: false, error: hata });
  });

  it("application/msword türündeki .docx dosyasını reddeder", () => {
    const dosya = new File(["Sentetik içerik"], "sentetik.docx", { type: DOC_MIME });

    expect(wordDosyasiniDogrula(dosya, "docx")).toEqual({
      ok: false,
      error: "Geçersiz Word dosya türü.",
    });
  });

  it("application/msword türündeki .doc dosyasını kabul eder", () => {
    const dosya = new File(["Sentetik içerik"], "sentetik.doc", { type: DOC_MIME });

    expect(wordDosyasiniDogrula(dosya, "doc")).toEqual({ ok: true });
  });
});
