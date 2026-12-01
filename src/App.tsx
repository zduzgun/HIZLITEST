import { useEffect, useState } from "react";
import Havuz from "./ekranlar/Havuz";
import SinavHazirla from "./ekranlar/SinavHazirla";
import Sinavlarim from "./ekranlar/Sinavlarim";
import Ayarlar from "./ekranlar/Ayarlar";
import { yedekDurumu } from "./lib/depo";
import { yedekHatirlatmasiGerekir } from "./lib/yedek-hatirlat";

const SEKMELER = ["Soru Havuzu", "Sınav Hazırla", "Sınavlarım", "Ayarlar"] as const;
const AYARLAR = 3;
/** Geri yüklemeden sonraki ilk açılışta gösterilecek güvenlik yedeği yolu. */
const GERI_YUKLEME_ANAHTARI = "hizlitest-geri-yuklendi";

type Ozellikler = {
  /** Geri yüklemeden sonra uygulamayı yeni veriyle yeniden açar (testte değiştirilir). */
  yenidenYukle?: () => void;
};

export default function App({ yenidenYukle = () => window.location.reload() }: Ozellikler) {
  const [secili, setSecili] = useState(0);
  // Her sekmenin kaç kez etkinleştiği: ekranlar açık kalır (yarım iş kaybolmaz),
  // sayaç artınca veriyi yeniden okur (başka sekmede eklenen soru ya da yeni ayar görünür).
  const [yenile, setYenile] = useState<number[]>(SEKMELER.map(() => 0));
  const [hatirlat, setHatirlat] = useState(false);
  const [geriYuklenen] = useState<string | null>(() => {
    const yol = sessionStorage.getItem(GERI_YUKLEME_ANAHTARI);
    if (yol) sessionStorage.removeItem(GERI_YUKLEME_ANAHTARI);
    return yol;
  });

  useEffect(() => {
    yedekDurumu()
      .then((d) => setHatirlat(yedekHatirlatmasiGerekir(d, new Date())))
      .catch(() => setHatirlat(false));
  }, []);

  function sec(i: number) {
    if (i === secili) return;
    setSecili(i);
    setYenile((y) => y.map((n, j) => (j === i ? n + 1 : n)));
  }

  function geriYuklendi(guvenlikYedegi: string) {
    sessionStorage.setItem(GERI_YUKLEME_ANAHTARI, guvenlikYedegi);
    yenidenYukle();
  }

  const ekran = (i: number) => {
    const ortak = { aktif: secili === i, yenile: yenile[i] };
    if (i === 0) return <Havuz {...ortak} />;
    if (i === 1) return <SinavHazirla {...ortak} />;
    if (i === 2) return <Sinavlarim {...ortak} />;
    return <Ayarlar {...ortak} onGeriYuklendi={geriYuklendi} />;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-center gap-6 border-b border-slate-200 bg-white px-6">
        <h1 className="py-3 text-lg font-semibold text-teal-800">HIZLITEST</h1>
        <nav className="flex" role="tablist">
          {SEKMELER.map((ad, i) => (
            <button
              key={ad}
              role="tab"
              aria-selected={secili === i}
              onClick={() => sec(i)}
              className={`border-b-2 px-4 py-3 text-sm ${secili === i ? "border-teal-700 font-medium text-teal-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}
            >
              {ad}
            </button>
          ))}
        </nav>
      </header>
      {hatirlat && (
        <div role="status" className="flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-50 px-6 py-2 text-sm">
          <span>Soru havuzunuzun yedeği 14 günden eski ya da hiç alınmamış. Bilgisayar bozulursa sorular kaybolabilir.</span>
          <button type="button" onClick={() => { setHatirlat(false); sec(AYARLAR); }} className="rounded bg-amber-700 px-3 py-1 text-white">Şimdi yedekle</button>
          <button type="button" onClick={() => setHatirlat(false)} className="rounded border px-3 py-1">Sonra</button>
        </div>
      )}
      {geriYuklenen && (
        <p className="border-b border-teal-200 bg-teal-50 px-6 py-2 text-sm text-teal-900">
          Yedek geri yüklendi. Önceki verilerinizin otomatik yedeği: {geriYuklenen}
        </p>
      )}
      {SEKMELER.map((ad, i) => (
        <main key={ad} className="p-6" hidden={secili !== i}>
          {ekran(i)}
        </main>
      ))}
    </div>
  );
}
