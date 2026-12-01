import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SinavKaydi } from "../lib/tipler";

const depo = vi.hoisted(() => ({ sinavListele: vi.fn(), sinavGetir: vi.fn() }));
vi.mock("../lib/depo", () => depo);
const pdf = vi.hoisted(() => ({ pdfOlarakKaydet: vi.fn() }));
vi.mock("../lib/pdf", () => pdf);
const kitapcik = vi.hoisted(() => ({ derle: vi.fn() }));
vi.mock("../lib/kitapcik", async (asil) => ({
  ...(await asil<typeof import("../lib/kitapcik")>()),
  kitapciklariDerle: kitapcik.derle,
}));

import Sinavlarim from "./Sinavlarim";

afterEach(() => {
  cleanup();
  Object.values(depo).forEach((f) => f.mockReset());
  pdf.pdfOlarakKaydet.mockReset();
});

const kayit: SinavKaydi = {
  id: 5, dersAd: "Anatomi", olusturma: "2026-12-01 10:00:00",
  dersId: 1, ad: "Final", tarih: "2026-12-20", sureDakika: 90, sikSayisi: 5,
  kapak: { ustSatirlar: ["T.C."], sinavAdi: "Final", tarih: "20.12.2026", sureDakika: 90, yonergeler: [] },
  sorular: [
    { kaynakSoruId: null, kokHtml: "<p>Eski içerik</p>", secenekler: Array.from({ length: 5 }, (_, i) => ({ html: `s${i}`, dogru: i === 2 })), siklariKaristirma: true, grupAnahtari: null, grupSira: null, grupOrtakHtml: null },
  ],
  kitapciklar: [{ harf: "A", ogeler: [{ soruSira: 0, sikDizilimi: [4, 3, 2, 1, 0], dogruHarf: "C" }] }],
};

describe("Sinavlarim", () => {
  it("kayıtlı sınavları listeler", async () => {
    depo.sinavListele.mockResolvedValue([{ id: 5, dersAd: "Anatomi", ad: "Final", tarih: "2026-12-20", kitapcikSayisi: 1, soruSayisi: 1 }]);
    render(<Sinavlarim />);
    expect(await screen.findByText("Final")).toBeInTheDocument();
    expect(screen.getByText(/1 soru, 1 kitapçık/)).toBeInTheDocument();
  });

  it("yeniden üretim kayıttan yapılır, karıştırma yeniden yapılmaz", async () => {
    depo.sinavListele.mockResolvedValue([{ id: 5, dersAd: "Anatomi", ad: "Final", tarih: "2026-12-20", kitapcikSayisi: 1, soruSayisi: 1 }]);
    depo.sinavGetir.mockResolvedValue(kayit);
    pdf.pdfOlarakKaydet.mockResolvedValue("C:\\x.pdf");
    render(<Sinavlarim />);
    await userEvent.click(await screen.findByRole("button", { name: "PDF'leri yeniden üret" }));
    await screen.findByText(/PDF'ler kaydedildi/);
    expect(depo.sinavGetir).toHaveBeenCalledWith(5);
    expect(kitapcik.derle).not.toHaveBeenCalled();
    const [html, ad] = pdf.pdfOlarakKaydet.mock.calls[0];
    expect(ad).toBe("Anatomi Final Kitapçık A");
    expect(html).toContain("Eski içerik");
    // Kayıttaki dizilim [4,3,2,1,0]: A şıkkında s4, E şıkkında s0 basılır.
    expect(html).toContain("A)</span>s4");
    expect(html).toContain("E)</span>s0");
  });

  it("kayıt yoksa bilgi verir", async () => {
    depo.sinavListele.mockResolvedValue([]);
    render(<Sinavlarim />);
    expect(await screen.findByText("Henüz kayıtlı sınav yok.")).toBeInTheDocument();
  });
});
