import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Soru } from "../lib/tipler";

vi.mock("../bilesenler/ZenginMetin", () => ({
  default: (p: { etiket: string; deger: string; onDegis: (h: string) => void }) => (
    <textarea aria-label={p.etiket} value={p.deger} onChange={(e) => p.onDegis(e.target.value)} />
  ),
}));

const depo = vi.hoisted(() => ({
  dersListele: vi.fn(),
  dersEkle: vi.fn(),
  konuListele: vi.fn(),
  konuEkle: vi.fn(),
  soruListele: vi.fn(),
  soruSil: vi.fn(),
  soruKaydet: vi.fn(),
  dersYenidenAdlandir: vi.fn(),
  konuYenidenAdlandir: vi.fn(),
}));
vi.mock("../lib/depo", () => depo);

import Havuz from "./Havuz";

function soru(id: number, konuId: number | null, kok: string, son: number | null = null): Soru {
  return {
    id, dersId: 1, konuId, kokHtml: `<p>${kok}</p>`, siklariKaristirma: true,
    secenekler: [{ html: "a", dogru: true }, { html: "b", dogru: false }, { html: "c", dogru: false }, { html: "d", dogru: false }],
    grupId: null, grupSira: null, grupOrtakHtml: null, sonKullanimSirasi: son,
  };
}

beforeEach(() => {
  depo.dersListele.mockResolvedValue([{ id: 1, ad: "Anatomi" }]);
  depo.konuListele.mockResolvedValue([{ id: 1, dersId: 1, ad: "Kemikler" }, { id: 2, dersId: 1, ad: "Kaslar" }]);
  depo.soruListele.mockResolvedValue([soru(1, 1, "Femur sorusu", 1), soru(2, 2, "Biceps sorusu"), soru(3, null, "Genel soru")]);
});

afterEach(() => {
  cleanup();
  Object.values(depo).forEach((f) => f.mockReset());
  vi.restoreAllMocks();
});

const kartlar = () => screen.queryAllByRole("article");

describe("Havuz", () => {
  it("dersin sorularını listeler, son kullanımı gösterir", async () => {
    render(<Havuz />);
    expect(await screen.findByText("Femur sorusu")).toBeInTheDocument();
    expect(kartlar()).toHaveLength(3);
    expect(within(kartlar()[0]).getByText("Son sınavda kullanıldı")).toBeInTheDocument();
  });

  it("konuya göre süzer ve kök metninde arar", async () => {
    render(<Havuz />);
    await screen.findByText("Femur sorusu");
    await userEvent.selectOptions(screen.getByLabelText("Konu süzgeci"), "2");
    expect(kartlar()).toHaveLength(1);
    expect(screen.getByText("Biceps sorusu")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Konu süzgeci"), "");
    await userEvent.type(screen.getByLabelText("Soru ara"), "genel");
    expect(kartlar()).toHaveLength(1);
    expect(screen.getByText("Genel soru")).toBeInTheDocument();
  });

  it("silmeden önce onay sorar, vazgeçilirse silmez", async () => {
    const onay = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    depo.soruSil.mockResolvedValue(undefined);
    render(<Havuz />);
    await screen.findByText("Femur sorusu");
    await userEvent.click(within(kartlar()[0]).getByRole("button", { name: "Sil" }));
    expect(depo.soruSil).not.toHaveBeenCalled();
    await userEvent.click(within(kartlar()[0]).getByRole("button", { name: "Sil" }));
    expect(onay).toHaveBeenCalledTimes(2);
    expect(depo.soruSil).toHaveBeenCalledWith(1);
  });

  it("dersin ve konunun adı değiştirilebilir", async () => {
    depo.dersYenidenAdlandir.mockResolvedValue(undefined);
    depo.konuYenidenAdlandir.mockResolvedValue(undefined);
    render(<Havuz />);
    await screen.findByText("Femur sorusu");
    await userEvent.click(screen.getByRole("button", { name: "Dersin adını değiştir" }));
    const kutu = screen.getByLabelText("Yeni ad");
    expect(kutu).toHaveValue("Anatomi");
    await userEvent.clear(kutu);
    await userEvent.type(kutu, "Anatomi I");
    await userEvent.click(screen.getByRole("button", { name: "Adı kaydet" }));
    expect(depo.dersYenidenAdlandir).toHaveBeenCalledWith(1, "Anatomi I");
    expect(await screen.findByRole("option", { name: "Anatomi I" })).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Konu süzgeci"), "2");
    await userEvent.click(screen.getByRole("button", { name: "Konunun adını değiştir" }));
    await userEvent.clear(screen.getByLabelText("Yeni ad"));
    await userEvent.type(screen.getByLabelText("Yeni ad"), "Kas sistemi");
    await userEvent.click(screen.getByRole("button", { name: "Adı kaydet" }));
    expect(depo.konuYenidenAdlandir).toHaveBeenCalledWith(2, "Kas sistemi");
  });

  it("aynı adda ders hatası Türkçe gösterilir", async () => {
    depo.dersEkle.mockRejectedValue(new Error("Bu adla bir kayıt zaten var."));
    render(<Havuz />);
    await screen.findByText("Femur sorusu");
    await userEvent.type(screen.getByLabelText("Yeni ders adı"), "Anatomi");
    await userEvent.click(screen.getByRole("button", { name: "Ders ekle" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Bu adla bir kayıt zaten var.");
  });

  it("hiç ders yoksa ders eklemeye yönlendirir", async () => {
    depo.dersListele.mockResolvedValue([]);
    render(<Havuz />);
    expect(await screen.findByText("Önce bir ders ekleyin.")).toBeInTheDocument();
  });
});
