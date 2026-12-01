import { useState } from "react";
import Havuz from "./ekranlar/Havuz";
import SinavHazirla from "./ekranlar/SinavHazirla";
import Sinavlarim from "./ekranlar/Sinavlarim";
import Ayarlar from "./ekranlar/Ayarlar";

const SEKMELER = [
  { ad: "Soru Havuzu", Ekran: Havuz },
  { ad: "Sınav Hazırla", Ekran: SinavHazirla },
  { ad: "Sınavlarım", Ekran: Sinavlarim },
  { ad: "Ayarlar", Ekran: Ayarlar },
] as const;

export default function App() {
  const [secili, setSecili] = useState(0);
  // Her sekmenin kaç kez etkinleştiği: ekranlar açık kalır (yarım iş kaybolmaz),
  // sayaç artınca veriyi yeniden okur (başka sekmede eklenen soru ya da yeni ayar görünür).
  const [yenile, setYenile] = useState<number[]>(SEKMELER.map(() => 0));

  function sec(i: number) {
    if (i === secili) return;
    setSecili(i);
    setYenile((y) => y.map((n, j) => (j === i ? n + 1 : n)));
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-center gap-6 border-b border-slate-200 bg-white px-6">
        <h1 className="py-3 text-lg font-semibold text-teal-800">HIZLITEST</h1>
        <nav className="flex" role="tablist">
          {SEKMELER.map((s, i) => (
            <button
              key={s.ad}
              role="tab"
              aria-selected={secili === i}
              onClick={() => sec(i)}
              className={`border-b-2 px-4 py-3 text-sm ${secili === i ? "border-teal-700 font-medium text-teal-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}
            >
              {s.ad}
            </button>
          ))}
        </nav>
      </header>
      {SEKMELER.map(({ ad, Ekran }, i) => (
        <main key={ad} className="p-6" hidden={secili !== i}>
          <Ekran aktif={secili === i} yenile={yenile[i]} />
        </main>
      ))}
    </div>
  );
}
