// Kapak varsayılanları ({N} şık sayısı, {S} süre); altında yedekleme bölümü.
import { useEffect, useState } from "react";
import { HataSimgesi, OnaySimgesi } from "../bilesenler/Simgeler";
import { ayarGetir, ayarKaydet } from "../lib/depo";
import { hataMetni } from "../lib/metinler";
import type { KapakAlanlari } from "../lib/tipler";
import YedekBolumu from "./YedekBolumu";

const satirlar = (metin: string) => metin.split("\n").map((s) => s.trim()).filter(Boolean);

type Ozellikler = {
  aktif?: boolean;
  yenile?: number;
  /** Geri yükleme bitince çağrılır (güvenlik yedeğinin yolu); uygulama yeni veriyle yeniden açılır. */
  onGeriYuklendi?: (guvenlikYedegi: string) => void;
};

export default function Ayarlar({ onGeriYuklendi }: Ozellikler) {
  const [kapak, setKapak] = useState<KapakAlanlari | null>(null);
  const [ust, setUst] = useState("");
  const [yonerge, setYonerge] = useState("");
  const [sure, setSure] = useState(60);
  const [ileti, setIleti] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  useEffect(() => {
    ayarGetir()
      .then((k) => {
        setKapak(k);
        setUst(k.ustSatirlar.join("\n"));
        setYonerge(k.yonergeler.join("\n"));
        setSure(k.sureDakika);
      })
      .catch((e) => setHata(hataMetni(e)));
  }, []);

  async function kaydet() {
    if (!kapak) return;
    setIleti(null);
    setHata(null);
    try {
      await ayarKaydet({ ...kapak, ustSatirlar: satirlar(ust), yonergeler: satirlar(yonerge), sureDakika: sure });
      setIleti("Kaydedildi.");
    } catch (e) {
      setHata(hataMetni(e));
    }
  }

  if (!kapak) {
    return hata ? (
      <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        <HataSimgesi className="h-4 w-4 shrink-0" />
        <span>{hata}</span>
      </p>
    ) : null;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <form
        className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 text-sm shadow-2xs"
        onSubmit={(e) => {
          e.preventDefault();
          void kaydet();
        }}
      >
        <h2 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">Kapak varsayılanları</h2>
        <label className="block">
          <span className="font-medium text-slate-800">Kapak üst satırları</span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Her satır kapağın en üstünde ortalı basılır (T.C., üniversite, fakülte).
          </span>
          <textarea
            aria-label="Kapak üst satırları"
            rows={4}
            value={ust}
            onChange={(e) => setUst(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="font-medium text-slate-800">Yönergeler</span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Her satır bir madde. {"{N}"} şık sayısıyla, {"{S}"} sınav süresiyle doldurulur.
          </span>
          <textarea
            aria-label="Yönergeler"
            rows={6}
            value={yonerge}
            onChange={(e) => setYonerge(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-3">
          <span className="font-medium text-slate-800">Varsayılan süre (dakika)</span>
          <input
            type="number"
            min={1}
            aria-label="Varsayılan süre"
            value={sure}
            onChange={(e) => setSure(Number(e.target.value))}
            className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-900 focus:border-teal-600 focus:outline-none"
          />
        </label>
        {hata && (
          <p role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
            <HataSimgesi className="h-4 w-4 shrink-0" />
            <span>{hata}</span>
          </p>
        )}
        {ileti && (
          <p className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-teal-900">
            <OnaySimgesi className="h-4 w-4 shrink-0 text-teal-700" />
            <span>{ileti}</span>
          </p>
        )}
        <div>
          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-5 py-2 font-medium text-white shadow-xs transition hover:bg-teal-800"
          >
            Kaydet
          </button>
        </div>
      </form>
      <YedekBolumu onGeriYuklendi={onGeriYuklendi} />
    </div>
  );
}
