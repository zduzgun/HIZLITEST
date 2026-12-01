import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const depo = vi.hoisted(() => ({
  ayarGetir: vi.fn(), ayarKaydet: vi.fn(),
  veriKlasoruYolu: vi.fn(() => Promise.resolve("C:\\Kullanici\\AppData\\Roaming\\HIZLITEST")),
}));
vi.mock("../lib/depo", () => depo);

import Ayarlar from "./Ayarlar";

afterEach(() => {
  cleanup();
  depo.ayarGetir.mockReset();
  depo.ayarKaydet.mockReset();
});

describe("Ayarlar", () => {
  it("kapak varsayılanlarını gösterir ve satır satır kaydeder", async () => {
    depo.ayarGetir.mockResolvedValue({
      ustSatirlar: ["T.C.", "GİRESUN ÜNİVERSİTESİ"],
      sinavAdi: "",
      tarih: "",
      sureDakika: 60,
      yonergeler: ["Her sorunun {N} seçeneği vardır."],
    });
    depo.ayarKaydet.mockResolvedValue(undefined);
    render(<Ayarlar />);
    const ust = await screen.findByLabelText("Kapak üst satırları");
    expect(ust).toHaveValue("T.C.\nGİRESUN ÜNİVERSİTESİ");
    await userEvent.clear(ust);
    await userEvent.type(ust, "T.C.{enter}ÖRNEK ÜNİVERSİTESİ{enter}{enter}DİŞ HEKİMLİĞİ FAKÜLTESİ");
    await userEvent.clear(screen.getByLabelText("Varsayılan süre"));
    await userEvent.type(screen.getByLabelText("Varsayılan süre"), "75");
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(depo.ayarKaydet).toHaveBeenCalledWith({
      ustSatirlar: ["T.C.", "ÖRNEK ÜNİVERSİTESİ", "DİŞ HEKİMLİĞİ FAKÜLTESİ"],
      sinavAdi: "",
      tarih: "",
      sureDakika: 75,
      yonergeler: ["Her sorunun {N} seçeneği vardır."],
    });
    expect(await screen.findByText("Kaydedildi.")).toBeInTheDocument();
  });
});
