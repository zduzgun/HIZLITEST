import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("./bilesenler/ZenginMetin", () => ({ default: () => null }));
const depo = vi.hoisted(() => ({
  dersListele: vi.fn(), dersEkle: vi.fn(), konuListele: vi.fn(), konuEkle: vi.fn(),
  soruListele: vi.fn(), soruSil: vi.fn(), soruKaydet: vi.fn(),
  ayarGetir: vi.fn(), ayarKaydet: vi.fn(), sinavKaydet: vi.fn(), sinavListele: vi.fn(), sinavGetir: vi.fn(),
}));
vi.mock("./lib/depo", () => depo);
vi.mock("./lib/pdf", () => ({ pdfOlarakKaydet: vi.fn() }));

import App from "./App";

beforeEach(() => {
  depo.dersListele.mockResolvedValue([{ id: 1, ad: "Anatomi" }]);
  depo.konuListele.mockResolvedValue([]);
  depo.soruListele.mockResolvedValue([]);
  depo.ayarGetir.mockResolvedValue({ ustSatirlar: [], sinavAdi: "", tarih: "", sureDakika: 60, yonergeler: [] });
  depo.sinavListele.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  Object.values(depo).forEach((f) => f.mockReset());
});

describe("App", () => {
  it("sekme değiştirip dönünce yarım iş kaybolmaz ve havuz yenilenir", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("tab", { name: "Sınav Hazırla" }));
    await userEvent.type(await screen.findByLabelText("Sınav adı"), "Final");
    await userEvent.click(screen.getByRole("tab", { name: "Soru Havuzu" }));
    const onceki = depo.soruListele.mock.calls.length;
    await userEvent.click(screen.getByRole("tab", { name: "Sınav Hazırla" }));
    expect(screen.getByLabelText("Sınav adı")).toHaveValue("Final");
    await vi.waitFor(() => expect(depo.soruListele.mock.calls.length).toBeGreaterThan(onceki));
  });
});
