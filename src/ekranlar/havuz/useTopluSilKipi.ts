// Havuzda toplu silme kipi: soru seçimi, tümünü seç/kaldır ve tek işlemde silme.
import { useCallback, useState } from "react";
import { sorulariTopluSil } from "../../lib/depo";
import type { Soru } from "../../lib/tipler";

/**
 * @param onSilindi Silinen soru kimlikleri ve etkilenen sayı ile çağrılır.
 * @param onHata Komut hatası.
 */
export function useTopluSilKipi(
  onSilindi: (silinenIdler: number[], silinenSayi: number) => void,
  onHata: (e: unknown) => void,
) {
  const [acik, setAcik] = useState(false);
  const [secim, setSecim] = useState<number[]>([]);
  const [siliniyor, setSiliniyor] = useState(false);

  const ac = useCallback(() => {
    setAcik(true);
    setSecim([]);
  }, []);

  const kapat = useCallback(() => {
    setAcik(false);
    setSecim([]);
  }, []);

  function sec(id: number, secili: boolean) {
    setSecim((x) => {
      if (secili) return x.includes(id) ? x : [...x, id];
      return x.filter((y) => y !== id);
    });
  }

  function tumunuDegistir(gorunen: Soru[]) {
    const gorunenIdler = gorunen.map((s) => s.id);
    if (gorunenIdler.length === 0) return;
    const kume = new Set(secim);
    const hepsiSecili = gorunenIdler.every((id) => kume.has(id));
    if (hepsiSecili) {
      const gorunenKumesi = new Set(gorunenIdler);
      setSecim((x) => x.filter((id) => !gorunenKumesi.has(id)));
    } else {
      setSecim((x) => [...new Set([...x, ...gorunenIdler])]);
    }
  }

  async function sil(gorunen: Soru[]) {
    const hedef = gorunen.filter((s) => secim.includes(s.id)).map((s) => s.id);
    if (hedef.length === 0 || siliniyor) return;
    if (
      !window.confirm(
        `Seçili ${hedef.length} soru havuzdan silinsin mi? Daha önce basılmış sınavlar etkilenmez.`,
      )
    ) {
      return;
    }
    setSiliniyor(true);
    try {
      const silinen = await sorulariTopluSil(hedef);
      kapat();
      onSilindi(hedef, silinen);
    } catch (e) {
      onHata(e);
    } finally {
      setSiliniyor(false);
    }
  }

  return { acik, ac, kapat, secim, sec, tumunuDegistir, sil, siliniyor };
}
