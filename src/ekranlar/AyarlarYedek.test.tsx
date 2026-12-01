import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const depo = vi.hoisted(() => ({
  ayarGetir: vi.fn(), ayarKaydet: vi.fn(), yedekAl: vi.fn(), yedekOzeti: vi.fn(), geriYukle: vi.fn(),
  veriKlasoruYolu: vi.fn(),
}));
vi.mock("../lib/depo", () => depo);
const diyalog = vi.hoisted(() => ({ save: vi.fn(), open: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => diyalog);

import Ayarlar from "./Ayarlar";

let onGeriYuklendi: ReturnType<typeof vi.fn<(guvenlik: string) => void>>;
beforeEach(() => {
  depo.ayarGetir.mockResolvedValue({ ustSatirlar: ["T.C."], sinavAdi: "", tarih: "", sureDakika: 60, yonergeler: [] });
  depo.veriKlasoruYolu.mockResolvedValue("C:\\Kullanici\\AppData\\Roaming\\HIZLITEST");
  onGeriYuklendi = vi.fn<(guvenlik: string) => void>();
});
afterEach(() => {
  cleanup();
  Object.values(depo).forEach((f) => f.mockReset());
  Object.values(diyalog).forEach((f) => f.mockReset());
});

const ciz = async () => {
  render(<Ayarlar onGeriYuklendi={onGeriYuklendi} />);
  await screen.findByLabelText("Kapak üst satırları");
};

describe("Ayarlar: yedek", () => {
  it("verilerin bulunduğu klasörü gösterir (taşınabilir sürüm gerçekten USB'ye mi yazıyor görülsün)", async () => {
    depo.veriKlasoruYolu.mockResolvedValue("E:\\HIZLITEST\\HIZLITEST-veri");
    await ciz();
    expect(await screen.findByText("Verileriniz bu klasörde: E:\\HIZLITEST\\HIZLITEST-veri")).toBeInTheDocument();
  });

  it("yedekle: .hizlitest önerir, kaydeder, yolu bildirir", async () => {
    diyalog.save.mockResolvedValue("C:\\Yedek\\HIZLITEST-yedek.hizlitest");
    depo.yedekAl.mockResolvedValue(undefined);
    await ciz();
    await userEvent.click(screen.getByRole("button", { name: "Yedekle" }));
    expect(diyalog.save).toHaveBeenCalledWith(expect.objectContaining({
      defaultPath: expect.stringMatching(/^HIZLITEST-yedek-\d{4}-\d{2}-\d{2}\.hizlitest$/),
      filters: [{ name: "HIZLITEST yedeği", extensions: ["hizlitest"] }],
    }));
    expect(depo.yedekAl).toHaveBeenCalledWith("C:\\Yedek\\HIZLITEST-yedek.hizlitest");
    expect(await screen.findByText(/Yedek kaydedildi: C:\\Yedek\\HIZLITEST-yedek\.hizlitest/)).toBeInTheDocument();
  });

  it("yedekle iptal edilirse bir şey yapılmaz", async () => {
    diyalog.save.mockResolvedValue(null);
    await ciz();
    await userEvent.click(screen.getByRole("button", { name: "Yedekle" }));
    expect(depo.yedekAl).not.toHaveBeenCalled();
  });

  it("geri yükle: önce özet ve uyarı, onayla geri yükler", async () => {
    diyalog.open.mockResolvedValue("D:\\eski.hizlitest");
    depo.yedekOzeti.mockResolvedValue({ dersSayisi: 2, soruSayisi: 40, sinavSayisi: 3, semaSurumu: 2 });
    depo.geriYukle.mockResolvedValue("C:\\veri\\otomatik-yedekler\\once.hizlitest");
    await ciz();
    await userEvent.click(screen.getByRole("button", { name: "Yedekten geri yükle" }));
    expect(depo.yedekOzeti).toHaveBeenCalledWith("D:\\eski.hizlitest");
    expect(await screen.findByText(/2 ders, 40 soru, 3 sınav/)).toBeInTheDocument();
    expect(screen.getByText(/mevcut veriler bu yedekle değiştirilecek/i)).toBeInTheDocument();
    expect(depo.geriYukle).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Geri yükle" }));
    expect(depo.geriYukle).toHaveBeenCalledWith("D:\\eski.hizlitest");
    expect(onGeriYuklendi).toHaveBeenCalledWith("C:\\veri\\otomatik-yedekler\\once.hizlitest");
  });

  it("geri yükleme vazgeçilirse çağrı yok", async () => {
    diyalog.open.mockResolvedValue("D:\\eski.hizlitest");
    depo.yedekOzeti.mockResolvedValue({ dersSayisi: 1, soruSayisi: 1, sinavSayisi: 0, semaSurumu: 2 });
    await ciz();
    await userEvent.click(screen.getByRole("button", { name: "Yedekten geri yükle" }));
    await userEvent.click(await screen.findByRole("button", { name: "Vazgeç" }));
    expect(depo.geriYukle).not.toHaveBeenCalled();
    expect(screen.queryByText(/1 ders/)).toBeNull();
  });

  it("geçersiz yedek dosyası hatası gösterilir", async () => {
    diyalog.open.mockResolvedValue("D:\\bozuk.hizlitest");
    depo.yedekOzeti.mockRejectedValue(new Error("Yedek geri yüklenemedi: dosya bir HIZLITEST yedeği değil"));
    await ciz();
    await userEvent.click(screen.getByRole("button", { name: "Yedekten geri yükle" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("dosya bir HIZLITEST yedeği değil");
    expect(depo.geriYukle).not.toHaveBeenCalled();
  });

  it("yeni yedek seçilince önceki onay kapanır; özeti alınamayan yedekle eskisi geri yüklenemez", async () => {
    diyalog.open.mockResolvedValueOnce("D:\\A.hizlitest").mockResolvedValueOnce("D:\\B.hizlitest");
    depo.yedekOzeti
      .mockResolvedValueOnce({ dersSayisi: 1, soruSayisi: 5, sinavSayisi: 0, semaSurumu: 2 })
      .mockRejectedValueOnce(new Error("Yedek geri yüklenemedi: yedek dosyası hasarlı"));
    await ciz();
    await userEvent.click(screen.getByRole("button", { name: "Yedekten geri yükle" }));
    expect(await screen.findByText(/1 ders, 5 soru/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Yedekten geri yükle" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("yedek dosyası hasarlı");
    expect(screen.queryAllByRole("button", { name: "Geri yükle" }).length).toBe(0);
    expect(depo.geriYukle).not.toHaveBeenCalled();
  });
});
