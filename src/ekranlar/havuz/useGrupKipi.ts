// Havuzda grup kurma kipi: seçilen sorular, ortak metin, grubu kurma ve çözme.
import { useState } from "react";
import { grupCoz, grupOlustur } from "../../lib/depo";
import type { Soru } from "../../lib/tipler";

/**
 * @param onDegisti Grup kurulunca ya da çözülünce çağrılır; liste yeniden okunmalıdır. Kurulunca bilgi metni de gelir.
 * @param onHata Komut hatası.
 */
export function useGrupKipi(dersId: number | null, onDegisti: (bilgi?: string) => void, onHata: (e: unknown) => void) {
  const [acik, setAcik] = useState(false);
  const [secim, setSecim] = useState<number[]>([]);
  const [metin, setMetin] = useState("");

  function kapat() {
    setAcik(false);
    setSecim([]);
    setMetin("");
  }

  function sec(id: number, secili: boolean) {
    setSecim((x) => (secili ? [...x, id] : x.filter((y) => y !== id)));
  }

  /** Grup sırası tıklama sırası değil, `gorunen` listesindeki sıradır. */
  async function olustur(gorunen: Soru[]) {
    if (dersId === null) return;
    try {
      const sirali = gorunen.filter((s) => secim.includes(s.id)).map((s) => s.id);
      await grupOlustur(dersId, metin, sirali);
      kapat();
      onDegisti("Grup kuruldu. Sınavda bu sorular birlikte ve bu sırayla basılır.");
    } catch (e) {
      onHata(e);
    }
  }

  async function coz(grupId: number) {
    if (!window.confirm("Grup dağıtılsın mı? Sorular havuzda kalır, ortak metin silinir.")) return;
    try {
      await grupCoz(grupId);
      onDegisti();
    } catch (e) {
      onHata(e);
    }
  }

  return { acik, ac: () => setAcik(true), kapat, secim, sec, metin, setMetin, olustur, coz };
}
