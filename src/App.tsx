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
  const { Ekran } = SEKMELER[secili];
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
              onClick={() => setSecili(i)}
              className={`border-b-2 px-4 py-3 text-sm ${secili === i ? "border-teal-700 font-medium text-teal-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}
            >
              {s.ad}
            </button>
          ))}
        </nav>
      </header>
      <main className="p-6">
        {/* Sekme değişince ekran yeniden kurulur, böylece başka sekmede eklenen veri görünür. */}
        <Ekran key={secili} />
      </main>
    </div>
  );
}
