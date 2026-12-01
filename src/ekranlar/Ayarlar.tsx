// Kapak varsayılanları ({N} şık sayısı, {S} süre); altında yedekleme bölümü.
import { useEffect, useState } from "react";
import { ayarGetir, ayarKaydet } from "../lib/depo";
import type { KapakAlanlari } from "../lib/tipler";
import { hataMetni } from "../lib/metinler";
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

  if (!kapak) return hata ? <p role="alert" className="text-red-700">{hata}</p> : null;

  return (
    <div className="space-y-6">
    <form className="max-w-2xl space-y-4 text-sm" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
      <label className="block">
        <span className="font-medium">Kapak üst satırları</span>
        <span className="block text-slate-500">Her satır kapağın en üstünde ortalı basılır (T.C., üniversite, fakülte).</span>
        <textarea aria-label="Kapak üst satırları" rows={4} value={ust} onChange={(e) => setUst(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
      </label>
      <label className="block">
        <span className="font-medium">Yönergeler</span>
        <span className="block text-slate-500">Her satır bir madde. {"{N}"} şık sayısıyla, {"{S}"} sınav süresiyle doldurulur.</span>
        <textarea aria-label="Yönergeler" rows={6} value={yonerge} onChange={(e) => setYonerge(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
      </label>
      <label className="block">
        <span className="font-medium">Varsayılan süre (dakika)</span>
        <input type="number" min={1} aria-label="Varsayılan süre" value={sure} onChange={(e) => setSure(Number(e.target.value))} className="ml-2 w-24 rounded border px-2 py-1" />
      </label>
      {hata && <p role="alert" className="text-red-700">{hata}</p>}
      {ileti && <p className="text-teal-800">{ileti}</p>}
      <button type="submit" className="rounded bg-teal-700 px-4 py-1.5 text-white">Kaydet</button>
    </form>
    <YedekBolumu onGeriYuklendi={onGeriYuklendi} />
    </div>
  );
}
