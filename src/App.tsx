import { useEffect, useState } from "react";
import {
  ArsivSimgesi,
  AyarSimgesi,
  HavuzSimgesi,
  MarkaSimgesi,
  OnaySimgesi,
  SinavSimgesi,
  UyariSimgesi,
} from "./bilesenler/Simgeler";
import Ayarlar from "./ekranlar/Ayarlar";
import Havuz from "./ekranlar/Havuz";
import SinavHazirla from "./ekranlar/SinavHazirla";
import Sinavlarim from "./ekranlar/Sinavlarim";
import { yedekDurumu } from "./lib/depo";
import { yedekHatirlatmasiGerekir } from "./lib/yedek-hatirlat";

const SEKMELER = ["Soru Havuzu", "Sınav Hazırla", "Sınavlarım", "Ayarlar"] as const;
const SEKME_SIMGELERI = [HavuzSimgesi, SinavSimgesi, ArsivSimgesi, AyarSimgesi] as const;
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
    <div className="min-h-screen bg-[#f6f8fa] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2.5 py-3">
            <MarkaSimgesi className="h-7 w-7 shrink-0" />
            <h1 className="text-lg font-bold tracking-tight text-slate-900">HIZLITEST</h1>
          </div>
          <nav className="flex flex-wrap items-center gap-1" role="tablist">
            {SEKMELER.map((ad, i) => {
              const Simge = SEKME_SIMGELERI[i];
              const etkin = secili === i;
              return (
                <button
                  key={ad}
                  role="tab"
                  aria-selected={etkin}
                  onClick={() => sec(i)}
                  className={`flex items-center gap-2 border-b-2 px-3.5 py-3.5 text-sm transition ${
                    etkin
                      ? "border-teal-700 bg-teal-50/50 font-semibold text-teal-800"
                      : "border-transparent font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Simge className="h-4 w-4 shrink-0" />
                  <span>{ad}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {hatirlat && (
        <div className="mx-auto max-w-6xl px-6 pt-4">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 shadow-2xs"
          >
            <div className="flex items-center gap-2.5">
              <UyariSimgesi className="h-4 w-4 shrink-0 text-amber-700" />
              <span>Soru havuzunuzun yedeği 14 günden eski ya da hiç alınmamış. Bilgisayar bozulursa sorular kaybolabilir.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setHatirlat(false);
                  sec(AYARLAR);
                }}
                className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-amber-800"
              >
                Şimdi yedekle
              </button>
              <button
                type="button"
                onClick={() => setHatirlat(false)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 transition hover:bg-amber-100/60"
              >
                Sonra
              </button>
            </div>
          </div>
        </div>
      )}

      {geriYuklenen && (
        <div className="mx-auto max-w-6xl px-6 pt-4">
          <p className="flex items-center gap-2.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900 shadow-2xs">
            <OnaySimgesi className="h-4 w-4 shrink-0 text-teal-700" />
            <span>Yedek geri yüklendi. Önceki verilerinizin otomatik yedeği: {geriYuklenen}</span>
          </p>
        </div>
      )}

      {SEKMELER.map((ad, i) => (
        <main key={ad} className="mx-auto max-w-6xl px-6 py-6" hidden={secili !== i}>
          {ekran(i)}
        </main>
      ))}
    </div>
  );
}
