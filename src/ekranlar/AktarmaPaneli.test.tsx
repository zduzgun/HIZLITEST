import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { onizSoruYap } from "../lib/aktarim/soru-aktarim-onizleme";
import type { DosyaOkumaSonucu } from "../lib/aktarim/dosya-oku";

vi.mock("../bilesenler/ZenginMetin", () => ({
  default: (p: { etiket: string; deger: string; onDegis: (h: string) => void }) => (
    <textarea aria-label={p.etiket} value={p.deger} onChange={(e) => p.onDegis(e.target.value)} />
  ),
}));
const oku = vi.hoisted(() => ({ wordDosyasiniOku: vi.fn(), htmliOku: vi.fn() }));
vi.mock("../lib/aktarim/dosya-oku", () => oku);
const depo = vi.hoisted(() => ({ sorulariTopluKaydet: vi.fn(), grupOlustur: vi.fn(), resimPngYap: vi.fn() }));
vi.mock("../lib/depo", () => depo);

import AktarmaPaneli from "./AktarmaPaneli";

const sik5 = ["a", "b", "c", "d", "e"];
const soru = (no: number, dogruIndex: number | null, ek: Record<string, unknown> = {}) =>
  onizSoruYap({ no, kok: `Soru ${no} kökü`, kokHtml: null, secenekler: sik5, dogruIndex, ...ek });
const sonuc = (ad: string, sorular: ReturnType<typeof soru>[], uyarilar: string[] = []): DosyaOkumaSonucu => ({ ad, ok: true, sorular, uyarilar });
const dosya = (ad: string) => new File(["x"], ad, { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });

let onBitti: ReturnType<typeof vi.fn<(eklenen: number) => void>>;
function ciz() {
  onBitti = vi.fn<(eklenen: number) => void>();
  render(<AktarmaPaneli dersId={1} konular={[{ id: 4, dersId: 1, ad: "Proteinler" }]} onBitti={onBitti} onKapat={vi.fn()} />);
}
const yukle = (...dosyalar: File[]) => userEvent.upload(screen.getByLabelText("Word dosyası seç"), dosyalar);
const kaydetDugmesi = () => screen.getByRole("button", { name: /soruyu havuza ekle$/ });

beforeEach(() => {
  oku.wordDosyasiniOku.mockImplementation(async (f: File) => {
    if (f.name === "bir.docx") return sonuc("bir.docx", [soru(1, 2), soru(2, null)]);
    if (f.name === "iki.docx") return sonuc("iki.docx", [soru(1, 0)]);
    if (f.name === "bozuk.docx") return { ad: "bozuk.docx", ok: false, hata: "Dosya okunamadı." };
    throw new Error("beklenmeyen dosya");
  });
  depo.sorulariTopluKaydet.mockImplementation(async (g: unknown[]) => g.map((_, i) => 100 + i));
  depo.grupOlustur.mockResolvedValue(9);
});
afterEach(() => {
  cleanup();
  Object.values(oku).forEach((f) => f.mockReset());
  Object.values(depo).forEach((f) => f.mockReset());
});

describe("AktarmaPaneli", () => {
  it("birden çok dosya bırakılır, her biri kendi başlığıyla listelenir", async () => {
    ciz();
    await yukle(dosya("bir.docx"), dosya("iki.docx"));
    const bolumler = await screen.findAllByRole("region");
    expect(bolumler.map((b) => within(b).getByRole("heading").textContent)).toEqual([
      expect.stringContaining("bir.docx"),
      expect.stringContaining("iki.docx"),
    ]);
    expect(kaydetDugmesi()).toHaveTextContent("Seçili 3 soruyu havuza ekle");
  });

  it("dosyalar sürüklenip bırakılınca da okunur", async () => {
    ciz();
    const alan = screen.getByText(/Word dosyalarını buraya bırakın/).parentElement!;
    fireEvent.drop(alan, { dataTransfer: { files: [dosya("bir.docx"), dosya("iki.docx")] } });
    expect(await screen.findAllByRole("region")).toHaveLength(2);
    expect(oku.wordDosyasiniOku).toHaveBeenCalledTimes(2);
  });

  it("iki dosyada aynı numaralı sorunun doğru şıkkı birbirinden bağımsızdır", async () => {
    ciz();
    await yukle(dosya("bir.docx"), dosya("iki.docx"));
    const [, ikinci] = await screen.findAllByRole("region");
    const [b1] = within(ikinci).getAllByRole("article");
    await userEvent.click(within(b1).getByLabelText("D doğru"));
    const [birinci] = screen.getAllByRole("region");
    const [a1] = within(birinci).getAllByRole("article");
    expect(within(a1).getByLabelText("C doğru")).toBeChecked();
    await userEvent.click(kaydetDugmesi());
    const girdiler = depo.sorulariTopluKaydet.mock.calls[0][0];
    const dogru = (g: { secenekler: { dogru: boolean }[] }) => g.secenekler.findIndex((s) => s.dogru);
    expect(girdiler.map(dogru)).toEqual([2, 0, 3]);
  });

  it("aynı dosya ikinci kez eklenmez", async () => {
    ciz();
    const f = dosya("bir.docx");
    await yukle(f);
    await screen.findByRole("region");
    await yukle(f);
    expect(oku.wordDosyasiniOku).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(screen.getByText(/bir\.docx zaten listede/)).toBeInTheDocument();
  });

  it("aynı dosya ilki okunurken tekrar bırakılırsa da bir kez okunur", async () => {
    let bitir!: (s: DosyaOkumaSonucu) => void;
    oku.wordDosyasiniOku.mockImplementation(() => new Promise<DosyaOkumaSonucu>((r) => { bitir = r; }));
    ciz();
    const f = dosya("bir.docx");
    await yukle(f);
    await yukle(f);
    expect(oku.wordDosyasiniOku).toHaveBeenCalledTimes(1);
    bitir(sonuc("bir.docx", [soru(1, 0)]));
    await screen.findByRole("region");
    expect(screen.getAllByRole("region")).toHaveLength(1);
  });

  it("okunamayan dosya hatası adıyla görünür, diğerleri listelenir", async () => {
    ciz();
    await yukle(dosya("bozuk.docx"), dosya("iki.docx"));
    expect(await screen.findByText(/bozuk\.docx: Dosya okunamadı\./)).toBeInTheDocument();
    expect(screen.getAllByRole("region")).toHaveLength(1);
  });

  it("varsayılan A uyarısı ve anahtardan gelen doğru şık görünür", async () => {
    ciz();
    await yukle(dosya("bir.docx"));
    const [k1, k2] = await screen.findAllByRole("article");
    expect(within(k1).getByLabelText("C doğru")).toBeChecked();
    expect(within(k2).getByLabelText("A doğru")).toBeChecked();
    expect(within(k2).getByText(/varsayılan A/)).toBeInTheDocument();
  });

  it("önizlemede seçilen doğru şık kaydedilir", async () => {
    ciz();
    await yukle(dosya("bir.docx"));
    const [, k2] = await screen.findAllByRole("article");
    await userEvent.click(within(k2).getByLabelText("B doğru"));
    await userEvent.selectOptions(screen.getByLabelText("Konu"), "4");
    await userEvent.click(kaydetDugmesi());
    const girdiler = depo.sorulariTopluKaydet.mock.calls[0][0];
    expect(girdiler).toHaveLength(2);
    expect(girdiler[1].secenekler.map((s: { dogru: boolean }) => s.dogru)).toEqual([false, true, false, false, false]);
    expect(girdiler.every((g: { dersId: number; konuId: number }) => g.dersId === 1 && g.konuId === 4)).toBe(true);
    expect(onBitti).toHaveBeenCalledWith(2);
  });

  it("engelli soru seçilemez, aktarılabilir sayısı düğmede yazar", async () => {
    oku.wordDosyasiniOku.mockResolvedValue(sonuc("bir.docx", [soru(1, 0), onizSoruYap({ no: 2, kok: "Eksik", kokHtml: null, secenekler: ["a", "b", "c"], dogruIndex: null, aktarimEngelleri: ["3 şık bulundu (4 ya da 5 olmalı)."] })]));
    ciz();
    await yukle(dosya("bir.docx"));
    const [, k2] = await screen.findAllByRole("article");
    expect(within(k2).getByRole("checkbox", { name: /Aktar/ })).toBeDisabled();
    expect(within(k2).getByText(/3 şık bulundu/)).toBeInTheDocument();
    expect(kaydetDugmesi()).toHaveTextContent("Seçili 1 soruyu havuza ekle");
  });

  it("ortak metinli sorular 'grup olarak sakla' ile grup olur", async () => {
    const ortak = { ilk: 5, son: 6, html: "<p>Vaka metni</p>" };
    oku.wordDosyasiniOku.mockResolvedValue(sonuc("vaka.docx", [
      soru(5, 0, { ortak, ortaksizKokHtml: "<p>Birinci</p>", kokHtml: "<p>Vaka metni</p><p>Birinci</p>" }),
      soru(6, 1, { ortak, ortaksizKokHtml: "<p>İkinci</p>", kokHtml: "<p>Vaka metni</p><p>İkinci</p>" }),
    ]));
    ciz();
    await yukle(dosya("vaka.docx"));
    const grupKutusu = await screen.findByLabelText("5-6. sorular grup olarak saklansın");
    expect(grupKutusu).toBeChecked();
    await userEvent.click(kaydetDugmesi());
    const girdiler = depo.sorulariTopluKaydet.mock.calls[0][0];
    expect(girdiler.map((g: { kokHtml: string }) => g.kokHtml)).toEqual(["<p>Birinci</p>", "<p>İkinci</p>"]);
    // Sorular ve grup tek istekte (Rust'ta tek işlem) yazılır; ayrı grup çağrısı yoktur.
    expect(depo.sorulariTopluKaydet.mock.calls[0][1]).toEqual([{ ortakHtml: "<p>Vaka metni</p>", indeksler: [0, 1] }]);
    expect(depo.grupOlustur).not.toHaveBeenCalled();
  });

  it("grup kutusu kaldırılırsa sorular ortak metinle tek tek kaydedilir", async () => {
    const ortak = { ilk: 5, son: 6, html: "<p>Vaka</p>" };
    oku.wordDosyasiniOku.mockResolvedValue(sonuc("vaka.docx", [
      soru(5, 0, { ortak, ortaksizKokHtml: "<p>B</p>", kokHtml: "<p>Vaka</p><p>B</p>" }),
      soru(6, 0, { ortak, ortaksizKokHtml: "<p>İ</p>", kokHtml: "<p>Vaka</p><p>İ</p>" }),
    ]));
    ciz();
    await yukle(dosya("vaka.docx"));
    await userEvent.click(await screen.findByLabelText("5-6. sorular grup olarak saklansın"));
    await userEvent.click(kaydetDugmesi());
    expect(depo.sorulariTopluKaydet.mock.calls[0][0][0].kokHtml).toBe("<p>Vaka</p><p>B</p>");
    expect(depo.grupOlustur).not.toHaveBeenCalled();
    expect(depo.sorulariTopluKaydet.mock.calls[0][1]).toEqual([]);
  });

  it("iki dosyada aynı aralık: tek soru kalan dosya grupsuz, diğeri kendi grubuyla kaydedilir", async () => {
    const ortakA = { ilk: 1, son: 2, html: "<p>Vaka A</p>" };
    const ortakB = { ilk: 1, son: 2, html: "<p>Vaka B</p>" };
    oku.wordDosyasiniOku.mockImplementation(async (f: File) => {
      if (f.name === "vaka1.docx") return sonuc("vaka1.docx", [
        soru(1, 0, { ortak: ortakA, ortaksizKokHtml: "<p>A1</p>", kokHtml: "<p>Vaka A</p><p>A1</p>" }),
        soru(2, 0, { ortak: ortakA, ortaksizKokHtml: "<p>A2</p>", kokHtml: "<p>Vaka A</p><p>A2</p>" }),
      ]);
      return sonuc("vaka2.docx", [
        soru(1, 0, { ortak: ortakB, ortaksizKokHtml: "<p>B1</p>", kokHtml: "<p>Vaka B</p><p>B1</p>" }),
        soru(2, 0, { ortak: ortakB, ortaksizKokHtml: "<p>B2</p>", kokHtml: "<p>Vaka B</p><p>B2</p>" }),
      ]);
    });
    ciz();
    await yukle(dosya("vaka1.docx"), dosya("vaka2.docx"));
    const [birinci] = await screen.findAllByRole("region");
    const [, a2] = within(birinci).getAllByRole("article");
    await userEvent.click(within(a2).getByRole("checkbox", { name: /Aktar/ }));
    await userEvent.click(kaydetDugmesi());
    const [girdiler, gruplar] = depo.sorulariTopluKaydet.mock.calls[0];
    expect(girdiler.map((g: { kokHtml: string }) => g.kokHtml)).toEqual(["<p>Vaka A</p><p>A1</p>", "<p>B1</p>", "<p>B2</p>"]);
    expect(gruplar).toEqual([{ ortakHtml: "<p>Vaka B</p>", indeksler: [1, 2] }]);
  });

  it("konuma bağlı şıklar sabit gelir, hoca değiştirebilir", async () => {
    oku.wordDosyasiniOku.mockResolvedValue(sonuc("bir.docx", [
      onizSoruYap({ no: 1, kok: "Kök", kokHtml: null, secenekler: ["a", "b", "c", "d", "Yukarıdakilerin hepsi"], dogruIndex: 4 }),
      soru(2, 0),
    ]));
    ciz();
    await yukle(dosya("bir.docx"));
    const [k1, k2] = await screen.findAllByRole("article");
    expect(within(k1).getByLabelText("Şıkların yeri sabit: soru 1")).toBeChecked();
    expect(within(k2).getByLabelText("Şıkların yeri sabit: soru 2")).not.toBeChecked();
    await userEvent.click(within(k2).getByLabelText("Şıkların yeri sabit: soru 2"));
    await userEvent.click(kaydetDugmesi());
    const girdiler = depo.sorulariTopluKaydet.mock.calls[0][0];
    expect(girdiler.map((g: { siklariKaristirma: boolean }) => g.siklariKaristirma)).toEqual([false, false]);
  });

  it("yapıştırılan metin de ayrıştırılır", async () => {
    oku.htmliOku.mockReturnValue(sonuc("Yapıştırılan metin 1", [soru(1, 0)]));
    ciz();
    await userEvent.type(screen.getByLabelText("Yapıştırılan sorular"), "1. Kök");
    await userEvent.click(screen.getByRole("button", { name: "Ayrıştır" }));
    expect(oku.htmliOku).toHaveBeenCalledWith("Yapıştırılan metin 1", "1. Kök");
    expect(await screen.findByRole("heading", { name: /Yapıştırılan metin 1/ })).toBeInTheDocument();
  });

  it("kayıt hatası gösterilir, panel kapanmaz", async () => {
    depo.sorulariTopluKaydet.mockRejectedValue(new Error("Her soruda tam olarak bir doğru şık olmalı."));
    ciz();
    await yukle(dosya("iki.docx"));
    await screen.findByRole("article");
    await userEvent.click(kaydetDugmesi());
    expect(await screen.findByRole("alert")).toHaveTextContent("Her soruda tam olarak bir doğru şık olmalı.");
    expect(onBitti).not.toHaveBeenCalled();
  });

  it("eklenen dosyalar üst şeritte simgeleri ve hazır sayılarıyla görünür", async () => {
    ciz();
    await yukle(dosya("bir.docx"), dosya("iki.docx"));
    const serit = await screen.findByTestId("dosya-seridi");
    expect(within(serit).getByText("bir.docx")).toBeInTheDocument();
    expect(within(serit).getByText("iki.docx")).toBeInTheDocument();
    expect(within(serit).getByText("2/2 hazır")).toBeInTheDocument();
    expect(within(serit).getByText("1/1 hazır")).toBeInTheDocument();
  });

  it("üst şeritten dosya kaldırılınca önizleme güncellenir ve dosya tekrar eklenebilir", async () => {
    ciz();
    const f = dosya("bir.docx");
    await yukle(f, dosya("iki.docx"));
    await screen.findByTestId("dosya-seridi");
    await userEvent.click(screen.getByRole("button", { name: "bir.docx dosyasını kaldır" }));
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(kaydetDugmesi()).toHaveTextContent("Seçili 1 soruyu havuza ekle");
    await yukle(f);
    expect(await screen.findAllByRole("region")).toHaveLength(2);
    expect(oku.wordDosyasiniOku).toHaveBeenCalledTimes(3);
  });

  it("üst şeritteki dosya simgesine tıklayınca yalnız o dosyaya odaklanır, Tümünü göster geri açar", async () => {
    ciz();
    await yukle(dosya("bir.docx"), dosya("iki.docx"));
    const serit = await screen.findByTestId("dosya-seridi");
    await userEvent.click(within(serit).getByRole("button", { name: /iki\.docx/, pressed: false }));
    const odakli = screen.getAllByRole("region");
    expect(odakli).toHaveLength(1);
    expect(within(odakli[0]).getByRole("heading")).toHaveTextContent(/iki\.docx/);
    await userEvent.click(within(serit).getByRole("button", { name: "Tümünü göster" }));
    expect(screen.getAllByRole("region")).toHaveLength(2);
  });
});
