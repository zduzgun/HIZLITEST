export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const DOCX_MAX_BYTES = 10 * 1024 * 1024;
export const OPTIK_MAX_BYTES = 2 * 1024 * 1024;

type ValidationOk = { ok: true; mime?: string; extension?: string };
type ValidationError = { ok: false; error: string };
export type UploadValidation = ValidationOk | ValidationError;

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const TEHLIKELI_ARA_UZANTI = /\.(?:exe|com|bat|cmd|msi|ps1|js|jsx|ts|tsx|html?|svg|php|jar|scr|dll|sh)\./i;

function guvenliDosyaAdi(name: string): boolean {
  if (!name || /[\u0000-\u001f\u007f]/.test(name)) return false;
  if (/[\\/:]/.test(name) || name.includes("..")) return false;
  return !TEHLIKELI_ARA_UZANTI.test(name);
}

function extension(name: string): string {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] ?? "";
}

async function prefix(file: Blob, length = 16): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, length).arrayBuffer());
}

function starts(bytes: Uint8Array, expected: number[]): boolean {
  return expected.every((value, index) => bytes[index] === value);
}

function imageSignature(bytes: Uint8Array): { mime: string; extension: string } | null {
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", extension: "png" };
  }
  if (starts(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", extension: "jpg" };
  if (starts(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) || starts(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])) {
    return { mime: "image/gif", extension: "gif" };
  }
  if (starts(bytes, [0x52, 0x49, 0x46, 0x46]) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

export async function validateImageFile(file: File): Promise<UploadValidation> {
  if (!guvenliDosyaAdi(file.name)) return { ok: false, error: "Geçersiz dosya adı." };
  if (file.size <= 0) return { ok: false, error: "Boş dosya yüklenemez." };
  if (file.size > IMAGE_MAX_BYTES) return { ok: false, error: "Resim en fazla 5 MB olabilir." };
  const detected = imageSignature(await prefix(file));
  if (!detected) return { ok: false, error: "Yalnız PNG, JPEG, GIF ya da WebP resmi kabul edilir." };
  const ext = extension(file.name);
  if (!ext) return { ok: false, error: "Dosya uzantisi gerekli." };
  const allowedExt = detected.extension === "jpg" ? ["jpg", "jpeg"] : [detected.extension];
  if (ext && !allowedExt.includes(ext)) return { ok: false, error: "Dosya uzantisi ile icerigi uyusmuyor." };
  if (file.type && file.type !== detected.mime && !(detected.mime === "image/jpeg" && file.type === "image/jpg")) {
    return { ok: false, error: "Dosya türü ile içeriği uyuşmuyor." };
  }
  return { ok: true, ...detected };
}

export async function validateDocxFile(file: File): Promise<UploadValidation> {
  if (!guvenliDosyaAdi(file.name)) return { ok: false, error: "Geçersiz dosya adı." };
  if (extension(file.name) !== "docx") return { ok: false, error: "Yalnız .docx dosyası kabul edilir." };
  if (file.size <= 0) return { ok: false, error: "Boş dosya yüklenemez." };
  if (file.size > DOCX_MAX_BYTES) return { ok: false, error: "Word dosyası en fazla 10 MB olabilir." };
  if (file.type && ![DOCX_MIME, "application/zip", "application/octet-stream"].includes(file.type)) {
    return { ok: false, error: "Geçersiz Word dosya türü." };
  }
  const bytes = await prefix(file, 4);
  const zip = starts(bytes, [0x50, 0x4b, 0x03, 0x04]) || starts(bytes, [0x50, 0x4b, 0x05, 0x06]) || starts(bytes, [0x50, 0x4b, 0x07, 0x08]);
  return zip ? { ok: true, mime: DOCX_MIME, extension: "docx" } : { ok: false, error: "Dosya geçerli bir Word (.docx) belgesi değil." };
}

export async function validateOptikFile(file: File): Promise<UploadValidation> {
  if (!guvenliDosyaAdi(file.name)) return { ok: false, error: "Geçersiz dosya adı." };
  if (!["dat", "txt"].includes(extension(file.name))) return { ok: false, error: "Yalniz .dat veya .txt dosyasi kabul edilir." };
  if (file.size <= 0) return { ok: false, error: "Boş dosya yüklenemez." };
  if (file.size > OPTIK_MAX_BYTES) return { ok: false, error: "Optik dosyasi en fazla 2 MB olabilir." };
  if (file.type && !["text/plain", "application/octet-stream"].includes(file.type)) {
    return { ok: false, error: "Gecersiz optik dosya turu." };
  }
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 4096)).arrayBuffer());
  if (bytes.includes(0)) return { ok: false, error: "Ikili dosya icerigi kabul edilmez." };
  return { ok: true };
}

export async function imageDataUriToValidatedFile(dataUri: string): Promise<{ file: File; mime: string; extension: string }> {
  const match = dataUri.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/]*={0,2})$/i);
  if (!match) {
    throw new Error("Desteklenmeyen resim veri turu.");
  }
  const [, declaredMime, encoded] = match;
  if (!encoded || encoded.length % 4 !== 0 || encoded.length > Math.ceil(IMAGE_MAX_BYTES / 3) * 4 + 4) {
    throw new Error("Geçersiz resim verisi.");
  }

  let binary: string;
  try {
    binary = atob(encoded);
  } catch {
    throw new Error("Geçersiz resim verisi.");
  }
  if (!binary || binary.length > IMAGE_MAX_BYTES) throw new Error("Geçersiz resim verisi.");
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const mime = declaredMime.toLowerCase() === "image/jpg" ? "image/jpeg" : declaredMime.toLowerCase();
  const file = new File([bytes], `gorsel.${mime === "image/jpeg" ? "jpg" : mime.split("/")[1]}`, { type: mime });
  const result = await validateImageFile(file);
  if (!result.ok || !result.mime || !result.extension) throw new Error(result.ok ? "Gecersiz resim." : result.error);
  return { file, mime: result.mime, extension: result.extension };
}
