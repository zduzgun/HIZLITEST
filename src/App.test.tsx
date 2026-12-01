import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("./bilesenler/ZenginMetin", () => ({ default: () => null }));
const depo = vi.hoisted(() => ({
  dersListele: vi.fn(), dersEkle: vi.fn(), konuListele: vi.fn(), konuEkle: vi.fn(),
  soruListele: vi.fn(), soruSil: vi.fn(), soruKaydet: vi.fn(),
  ayarGetir: vi.fn(), ayarKaydet: vi.fn(), sinavKaydet: vi.fn(), sinavListele: vi.fn(), sinavGetir: vi.fn(),
  yedekDurumu: vi.fn(), yedekAl: vi.fn(), yedekOzeti: vi.fn(), geriYukle: vi.fn(), veriKlasoruYolu: vi.fn(),
}));
vi.mock("./lib/depo", () => depo);
vi.mock("./lib/pdf", () => ({ pdfOlarakKaydet: vi.fn() }));
const diyalog = vi.hoisted(() => ({ save: vi.fn(), open: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => diyalog);

import App from "./App";

const eskiTarih = "2020-01-01 10:00:00";

beforeEach(() => {
  depo.dersListele.mockResolvedValue([{ id: 1, ad: "Anatomi" }]);
  depo.konuListele.mockResolvedValue([]);
  depo.soruListele.mockResolvedValue([]);
  depo.ayarGetir.mockResolvedValue({ ustSatirlar: [], sinavAdi: "", tarih: "", sureDakika: 60, yonergeler: [] });
  depo.sinavListele.mockResolvedValue([]);
  depo.yedekDurumu.mockResolvedValue({ sonYedek: null, soruSayisi: 0, enEskiSoru: null });
  depo.veriKlasoruYolu.mockResolvedValue("C:\\Kullanici\\AppData\\Roaming\\HIZLITEST");
});
afterEach(() => {
  cleanup();
  Object.values(depo).forEach((f) => f.mockReset());
  sessionStorage.clear();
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

  it("yedek gerekiyorsa hatırlatır; 'Şimdi yedekle' Ayarlar'a götürür", async () => {
    depo.yedekDurumu.mockResolvedValue({ sonYedek: eskiTarih, soruSayisi: 12, enEskiSoru: eskiTarih });
    render(<App />);
    expect(await screen.findByRole("status")).toHaveTextContent(/yedek/i);
    await userEvent.click(screen.getByRole("button", { name: "Şimdi yedekle" }));
    expect(screen.getByRole("tab", { name: "Ayarlar" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("'Sonra' şeridi kapatır", async () => {
    depo.yedekDurumu.mockResolvedValue({ sonYedek: eskiTarih, soruSayisi: 12, enEskiSoru: eskiTarih });
    render(<App />);
    await screen.findByRole("status");
    await userEvent.click(screen.getByRole("button", { name: "Sonra" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("yedek gerekmiyorsa şerit yok", async () => {
    render(<App />);
    await vi.waitFor(() => expect(depo.yedekDurumu).toHaveBeenCalled());
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("geri yüklemeden sonra uygulama yenilenir ve güvenlik yedeği bildirilir", async () => {
    const yenidenYukle = vi.fn();
    diyalog.open.mockResolvedValue("D:\\eski.hizlitest");
    depo.yedekOzeti.mockResolvedValue({ dersSayisi: 1, soruSayisi: 2, sinavSayisi: 0, semaSurumu: 2 });
    depo.geriYukle.mockResolvedValue("C:\\veri\\otomatik-yedekler\\once.hizlitest");
    const { unmount } = render(<App yenidenYukle={yenidenYukle} />);
    await userEvent.click(screen.getByRole("tab", { name: "Ayarlar" }));
    await userEvent.click(await screen.findByRole("button", { name: "Yedekten geri yükle" }));
    await userEvent.click(await screen.findByRole("button", { name: "Geri yükle" }));
    expect(yenidenYukle).toHaveBeenCalled();
    unmount();
    // Yeniden açılış: ileti bir kez gösterilir.
    render(<App yenidenYukle={yenidenYukle} />);
    expect(await screen.findByText(/Yedek geri yüklendi/)).toHaveTextContent("C:\\veri\\otomatik-yedekler\\once.hizlitest");
    cleanup();
    render(<App yenidenYukle={yenidenYukle} />);
    expect(screen.queryByText(/Yedek geri yüklendi/)).toBeNull();
  });
});
