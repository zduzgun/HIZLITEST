import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Soru } from "../lib/tipler";

// Zengin metin kutusu testte düz metin kutusuyla değiştirilir.
vi.mock("../bilesenler/ZenginMetin", () => ({
  default: (p: { etiket: string; deger: string; onDegis: (h: string) => void }) => (
    <textarea aria-label={p.etiket} value={p.deger} onChange={(e) => p.onDegis(e.target.value)} />
  ),
}));

const soruKaydet = vi.fn();
vi.mock("../lib/depo", () => ({ soruKaydet: (...a: unknown[]) => soruKaydet(...a) }));

import SoruDuzenle from "./SoruDuzenle";

afterEach(() => {
  cleanup();
  soruKaydet.mockReset();
});

const konular = [
  { id: 1, dersId: 1, ad: "Kemikler" },
  { id: 2, dersId: 1, ad: "Kaslar" },
];

function ciz(soru: Soru | null = null, onKaydedildi = vi.fn()) {
  render(<SoruDuzenle dersId={1} konular={konular} soru={soru} onKaydedildi={onKaydedildi} onIptal={vi.fn()} />);
  return onKaydedildi;
}

const sikKutulari = () => screen.getAllByLabelText(/^Şık [A-E]$/);

describe("SoruDuzenle", () => {
  it("varsayılan 5 şık, 4'e geçince 4", async () => {
    ciz();
    expect(sikKutulari()).toHaveLength(5);
    await userEvent.selectOptions(screen.getByLabelText("Şık sayısı"), "4");
    expect(sikKutulari()).toHaveLength(4);
  });

  it("kök ve doğru şık olmadan Kaydet pasif, uyarı görünür", async () => {
    ciz();
    const kaydet = screen.getByRole("button", { name: "Kaydet" });
    expect(kaydet).toBeDisabled();
    expect(screen.getByText("Soru kökünü yazın.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Soru kökü"), "Kök");
    expect(screen.getByText("Doğru şıkkı işaretleyin.")).toBeInTheDocument();
    expect(kaydet).toBeDisabled();
    await userEvent.click(screen.getByLabelText("B doğru"));
    expect(kaydet).toBeEnabled();
  });

  it("kaydette soruKaydet doğru yükle çağrılır", async () => {
    soruKaydet.mockResolvedValue(42);
    const onKaydedildi = ciz();
    await userEvent.type(screen.getByLabelText("Soru kökü"), "Kök");
    for (const [i, kutu] of sikKutulari().entries()) await userEvent.type(kutu, `s${i}`);
    await userEvent.click(screen.getByLabelText("C doğru"));
    await userEvent.click(screen.getByLabelText("Şıkların yeri sabit kalsın"));
    await userEvent.selectOptions(screen.getByLabelText("Konu"), "2");
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(soruKaydet).toHaveBeenCalledWith({
      id: null,
      dersId: 1,
      konuId: 2,
      kokHtml: "Kök",
      secenekler: [0, 1, 2, 3, 4].map((i) => ({ html: `s${i}`, dogru: i === 2 })),
      siklariKaristirma: false,
      grupId: null,
      grupSira: null,
    });
    expect(onKaydedildi).toHaveBeenCalledWith(42);
  });

  it("düzenlemede mevcut soru dolu gelir, id ve grup korunur", async () => {
    soruKaydet.mockResolvedValue(9);
    const soru: Soru = {
      id: 9, dersId: 1, konuId: 1, kokHtml: "Eski", siklariKaristirma: true,
      secenekler: ["a", "b", "c", "d"].map((h, i) => ({ html: h, dogru: i === 3 })),
      grupId: 5, grupSira: 1, grupOrtakHtml: null, sonKullanimSirasi: null,
    };
    ciz(soru);
    expect(sikKutulari()).toHaveLength(4);
    expect(screen.getByLabelText("D doğru")).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(soruKaydet).toHaveBeenCalledWith(expect.objectContaining({ id: 9, kokHtml: "Eski", grupId: 5, grupSira: 1 }));
  });

  it("gömülü olmayan resim varsa kaydettirmez ve nedenini söyler", async () => {
    ciz();
    await userEvent.type(screen.getByLabelText("Soru kökü"), '<p>Şekil</p><img src="file:///C:/x.png">');
    await userEvent.click(screen.getByLabelText("A doğru"));
    expect(screen.getByRole("button", { name: "Kaydet" })).toBeDisabled();
    expect(screen.getByText(/Resim alınamadı/)).toBeInTheDocument();
  });

  it("kaydetme hatası ekranda gösterilir", async () => {
    soruKaydet.mockRejectedValue(new Error("Her soruda tam olarak bir doğru şık olmalı."));
    ciz();
    await userEvent.type(screen.getByLabelText("Soru kökü"), "Kök");
    await userEvent.click(screen.getByLabelText("A doğru"));
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Her soruda tam olarak bir doğru şık olmalı.");
  });
});
