export const DOCX_MAX_BYTES = 10 * 1024 * 1024;

type ValidationOk = { ok: true; mime?: string; extension?: string };
type ValidationError = { ok: false; error: string };
export type UploadValidation = ValidationOk | ValidationError;

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const DOCX_MIME_TURLERI = [DOCX_MIME, "application/zip", "application/octet-stream"];
const DOC_MIME_TURLERI = [...DOCX_MIME_TURLERI, "application/msword", "application/vnd.ms-word"];
const TEHLIKELI_ARA_UZANTI = /\.(?:exe|com|bat|cmd|msi|ps1|js|jsx|ts|tsx|html?|svg|php|jar|scr|dll|sh)\./i;

function guvenliDosyaAdi(name: string): boolean {
  if (!name || /[\u0000-\u001f\u007f]/.test(name)) return false;
  if (/[\\/:]/.test(name) || name.includes("..")) return false;
  return !TEHLIKELI_ARA_UZANTI.test(name);
}

export function baytBasliyorMu(baytlar: Uint8Array, beklenen: number[]): boolean {
  return beklenen.every((deger, indeks) => baytlar[indeks] === deger);
}

export function zipImzasiVarMi(baytlar: Uint8Array): boolean {
  return baytBasliyorMu(baytlar, [0x50, 0x4b, 0x03, 0x04]) ||
    baytBasliyorMu(baytlar, [0x50, 0x4b, 0x05, 0x06]) ||
    baytBasliyorMu(baytlar, [0x50, 0x4b, 0x07, 0x08]);
}

export function wordDosyasiniDogrula(file: File, uzanti: "doc" | "docx"): UploadValidation {
  if (!guvenliDosyaAdi(file.name)) return { ok: false, error: "Geçersiz dosya adı." };
  if (!file.name.toLowerCase().endsWith(`.${uzanti}`)) {
    return { ok: false, error: `Yalnız .${uzanti} dosyası kabul edilir.` };
  }
  if (file.size <= 0) return { ok: false, error: "Boş dosya yüklenemez." };
  const word = uzanti === "doc" ? "Word (.doc)" : "Word";
  if (file.size > DOCX_MAX_BYTES) return { ok: false, error: `${word} dosyası en fazla 10 MB olabilir.` };
  const izinliMime = uzanti === "doc" ? DOC_MIME_TURLERI : DOCX_MIME_TURLERI;
  if (file.type && !izinliMime.includes(file.type)) {
    return { ok: false, error: `Geçersiz ${word} dosya türü.` };
  }
  return { ok: true };
}

export async function validateDocxFile(file: File): Promise<UploadValidation> {
  const dogrulama = wordDosyasiniDogrula(file, "docx");
  if (!dogrulama.ok) return dogrulama;
  const baytlar = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return zipImzasiVarMi(baytlar)
    ? { ok: true, mime: DOCX_MIME, extension: "docx" }
    : { ok: false, error: "Dosya geçerli bir Word (.docx) belgesi değil." };
}
