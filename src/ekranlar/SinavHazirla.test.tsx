import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { KapakAlanlari, SinavGirdi, Soru } from "../lib/tipler";

const depo = vi.hoisted(() => ({
  dersListele: vi.fn(),
  konuListele: vi.fn(),
  soruListele: vi.fn(),
  ayarGetir: vi.fn(),
  sinavKaydet: vi.fn(),
}));
vi.mock("../lib/depo", () => depo);
const pdf = vi.hoisted(() => ({ pdfOlarakKaydet: vi.fn() }));
vi.mock("../lib/pdf", () => pdf);

import SinavHazirla from "./SinavHazirla";

const kapak: KapakAlanlari = {
  ustSatirlar: ["T.C."], sinavAdi: "", tarih: "", sureDakika: 60, yonergeler: ["Her sorunun {N} seçeneği vardır."],
};

function soru(id: number, n: 4 | 5, konuId = 1, son: number | null = null): Soru {
  return {
    id, dersId: 1, konuId, kokHtml: `<p>Soru ${id}</p>`, siklariKaristirma: true,
    secenekler: Array.from({ length: n }, (_, i) => ({ html: `s${i}`, dogru: i === 0 })),
    grupId: null, grupSira: null, grupOrtakHtml: null, sonKullanimSirasi: son,
  };
}

const besli = [1, 2, 3, 4, 5].map((i) => soru(i, 5));
const dortlu = [11, 12].map((i) => soru(i, 4));

beforeEach(() => {
  depo.dersListele.mockResolvedValue([{ id: 1, ad: "Anatomi" }]);
  depo.konuListele.mockResolvedValue([{ id: 1, dersId: 1, ad: "Kemikler" }]);
  depo.soruListele.mockImplementation(async (_d: number, n?: number) => (n === 4 ? dortlu : besli));
  depo.ayarGetir.mockResolvedValue(kapak);
  depo.sinavKaydet.mockResolvedValue(77);
  pdf.pdfOlarakKaydet.mockResolvedValue("C:\\x.pdf");
});

afterEach(() => {
  cleanup();
  Object.values(depo).forEach((f) => f.mockReset());
  pdf.pdfOlarakKaydet.mockReset();
});

const secimKutulari = () => screen.getAllByRole("checkbox", { name: /^Seç: / });

describe("SinavHazirla", () => {
  it("şık sayısı 4 seçilince yalnız 4 şıklı sorular listelenir", async () => {
    render(<SinavHazirla />);
    expect(await screen.findByText("Soru 1")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Şık sayısı"), "4");
    expect(await screen.findByText("Soru 11")).toBeInTheDocument();
    expect(depo.soruListele).toHaveBeenLastCalledWith(1, 4);
    expect(secimKutulari()).toHaveLength(2);
  });

  it("soru seçilmeden ya da sınav adı yokken Oluştur pasif", async () => {
    render(<SinavHazirla />);
    await screen.findByText("Soru 1");
    const olustur = screen.getByRole("button", { name: "Kitapçıkları oluştur" });
    expect(olustur).toBeDisabled();
    await userEvent.click(secimKutulari()[0]);
    expect(olustur).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Sınav adı"), "Ara Sınav");
    expect(olustur).toBeEnabled();
  });

  it("yetersiz soruda anlaşılır ileti", async () => {
    render(<SinavHazirla />);
    await screen.findByText("Soru 1");
    await userEvent.clear(screen.getByLabelText("Rastgele soru sayısı"));
    await userEvent.type(screen.getByLabelText("Rastgele soru sayısı"), "9");
    await userEvent.selectOptions(screen.getByLabelText("Rastgele konu"), "1");
    await userEvent.click(screen.getByRole("button", { name: "Rastgele doldur" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Kemikler: 9 soru istendi, uygun 5 soru var.");
  });

  it("rastgele doldurma son 2 sınavı varsayılan olarak hariç tutar", async () => {
    depo.soruListele.mockResolvedValue([soru(1, 5, 1, 1), soru(2, 5, 1, 2), soru(3, 5, 1, 3)]);
    render(<SinavHazirla />);
    await screen.findByText("Soru 1");
    expect(screen.getByLabelText("Son kaç sınavda kullanılanlar hariç")).toHaveValue(2);
    await userEvent.clear(screen.getByLabelText("Rastgele soru sayısı"));
    await userEvent.type(screen.getByLabelText("Rastgele soru sayısı"), "1");
    await userEvent.click(screen.getByRole("button", { name: "Rastgele doldur" }));
    expect(secimKutulari().map((k) => (k as HTMLInputElement).checked)).toEqual([false, false, true]);
  });

  async function hazirlaVeOlustur() {
    render(<SinavHazirla />);
    await screen.findByText("Soru 1");
    for (const k of secimKutulari().slice(0, 2)) await userEvent.click(k);
    await userEvent.type(screen.getByLabelText("Sınav adı"), "Ara Sınav");
    await userEvent.click(screen.getByRole("button", { name: "Kitapçıkları oluştur" }));
  }

  it("PDF yazılamazsa sınavın kaydedildiğini söyler ve ikinci kayda izin vermez", async () => {
    pdf.pdfOlarakKaydet.mockResolvedValueOnce("C:\\a.pdf").mockRejectedValueOnce(new Error("Dosya açık"));
    await hazirlaVeOlustur();
    const ileti = await screen.findByRole("alert");
    expect(ileti).toHaveTextContent("Sınav kaydedildi");
    expect(ileti).toHaveTextContent("PDF yazılamadı: Dosya açık");
    expect(screen.getByRole("button", { name: "Kitapçıkları oluştur" })).toBeDisabled();
    expect(depo.sinavKaydet).toHaveBeenCalledTimes(1);
  });

  it("kayıttan sonra PDF'ler aynı sınavdan yeniden kaydedilebilir", async () => {
    pdf.pdfOlarakKaydet.mockResolvedValueOnce(null);
    await hazirlaVeOlustur();
    await screen.findByText(/yarıda bırakıldı/);
    pdf.pdfOlarakKaydet.mockResolvedValue("C:\\x.pdf");
    await userEvent.click(screen.getByRole("button", { name: "PDF'leri tekrar kaydet" }));
    await screen.findByText(/PDF olarak kaydedildi/);
    expect(depo.sinavKaydet).toHaveBeenCalledTimes(1);
  });

  it("kayıttan sonra soru listesi yenilenir, Yeni sınav formu sıfırlar", async () => {
    render(<SinavHazirla />);
    await screen.findByText("Soru 1");
    await userEvent.click(secimKutulari()[0]);
    await userEvent.type(screen.getByLabelText("Sınav adı"), "Ara Sınav");
    const kayittanOnce = depo.soruListele.mock.calls.length;
    await userEvent.click(screen.getByRole("button", { name: "Kitapçıkları oluştur" }));
    await screen.findByText(/Sınav kaydedildi/);
    await vi.waitFor(() => expect(depo.soruListele.mock.calls.length).toBe(kayittanOnce + 1));
    await userEvent.click(screen.getByRole("button", { name: "Yeni sınav hazırla" }));
    expect(screen.getByLabelText("Sınav adı")).toHaveValue("");
    expect(secimKutulari().every((k) => !(k as HTMLInputElement).checked)).toBe(true);
    expect(screen.queryByText(/Sınav kaydedildi/)).toBeNull();
  });

  it("üst üste iki ayar okumasında son istek kazanır; eski yanıt varsayılan süreyi kilitlemez", async () => {
    let ilkCoz: (k: KapakAlanlari) => void = () => {};
    let ikinciCoz: (k: KapakAlanlari) => void = () => {};
    depo.ayarGetir
      .mockImplementationOnce(() => new Promise<KapakAlanlari>((r) => { ilkCoz = r; }))
      .mockImplementationOnce(() => new Promise<KapakAlanlari>((r) => { ikinciCoz = r; }));
    const { rerender } = render(<SinavHazirla aktif yenile={0} />);
    rerender(<SinavHazirla aktif yenile={1} />);
    await vi.waitFor(() => expect(depo.ayarGetir).toHaveBeenCalledTimes(2));
    ilkCoz({ ...kapak, sureDakika: 60 });
    await new Promise((r) => setTimeout(r, 0));
    ikinciCoz({ ...kapak, sureDakika: 90 });
    await vi.waitFor(() => expect(screen.getByLabelText("Süre")).toHaveValue(90));
  });

  it("yeniden etkinleşince veriyi yeniler ama seçimi korur", async () => {
    const { rerender } = render(<SinavHazirla aktif yenile={0} />);
    await screen.findByText("Soru 1");
    await userEvent.click(secimKutulari()[0]);
    const onceki = depo.soruListele.mock.calls.length;
    rerender(<SinavHazirla aktif yenile={1} />);
    await vi.waitFor(() => expect(depo.soruListele.mock.calls.length).toBe(onceki + 1));
    expect((secimKutulari()[0] as HTMLInputElement).checked).toBe(true);
  });

  it("oluşturunca sınav kaydedilir ve her kitapçık + anahtar PDF olarak istenir", async () => {
    render(<SinavHazirla />);
    await screen.findByText("Soru 1");
    for (const k of secimKutulari().slice(0, 3)) await userEvent.click(k);
    await userEvent.type(screen.getByLabelText("Sınav adı"), "Ara Sınav");
    await userEvent.selectOptions(screen.getByLabelText("Kitapçık sayısı"), "2");
    await userEvent.click(screen.getByRole("button", { name: "Kitapçıkları oluştur" }));

    expect(depo.sinavKaydet).toHaveBeenCalledTimes(1);
    const girdi: SinavGirdi = depo.sinavKaydet.mock.calls[0][0];
    expect(girdi.kitapciklar.map((k) => k.harf)).toEqual(["A", "B"]);
    expect(girdi.sorular.map((s) => s.kokHtml)).toEqual(["<p>Soru 1</p>", "<p>Soru 2</p>", "<p>Soru 3</p>"]);
    expect(girdi.sorular[0].kaynakSoruId).toBe(1);
    expect(girdi.sikSayisi).toBe(5);
    expect(girdi.kapak.sinavAdi).toBe("Ara Sınav");

    expect(await screen.findByText(/Sınav kaydedildi/)).toBeInTheDocument();
    const adlar = pdf.pdfOlarakKaydet.mock.calls.map((c) => c[1]);
    expect(adlar).toEqual(["Anatomi Ara Sınav Kitapçık A", "Anatomi Ara Sınav Kitapçık B", "Anatomi Ara Sınav Cevap Anahtarı"]);
    expect(pdf.pdfOlarakKaydet.mock.calls[1][0]).toContain("KİTAPÇIK TÜRÜ: B");
  });
});
