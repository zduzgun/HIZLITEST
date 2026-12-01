// Kapak varsayılanları ({N} şık sayısı, {S} süre) ve havuzun yedeklenmesi / geri yüklenmesi.
import { useEffect, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { ayarGetir, ayarKaydet, geriYukle, veriKlasoruYolu, yedekAl, yedekOzeti, type YedekOzeti } from "../lib/depo";
import type { KapakAlanlari } from "../lib/tipler";

const satirlar = (metin: string) => metin.split("\n").map((s) => s.trim()).filter(Boolean);
const YEDEK_SUZGECI = [{ name: "HIZLITEST yedeği", extensions: ["hizlitest"] }];
const hataMetni = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Ozellikler = {
  aktif?: boolean;
  yenile?: number;
  /** Geri yükleme bitince çağrılır (güvenlik yedeğinin yolu); uygulama yeni veriyle yeniden açılır. */
  onGeriYuklendi?: (guvenlikYedegi: string) => void;
};

function YedekBolumu({ onGeriYuklendi }: { onGeriYuklendi?: (g: string) => void }) {
  const [ileti, setIleti] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [onay, setOnay] = useState<{ yol: string; ozet: YedekOzeti } | null>(null);
  const [calisiyor, setCalisiyor] = useState(false);
  const [klasor, setKlasor] = useState<string | null>(null);

  useEffect(() => {
    let iptal = false;
    Promise.resolve()
      .then(() => veriKlasoruYolu())
      .then((yol) => { if (!iptal && yol) setKlasor(yol); })
      .catch(() => {});
    return () => { iptal = true; };
  }, []);

  async function yedekle() {
    setIleti(null);
    setHata(null);
    const bugun = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, yerel saat
    const hedef = await save({ defaultPath: `HIZLITEST-yedek-${bugun}.hizlitest`, filters: YEDEK_SUZGECI });
    if (!hedef) return;
    try {
      await yedekAl(hedef);
      setIleti(`Yedek kaydedildi: ${hedef}`);
    } catch (e) {
      setHata(hataMetni(e));
    }
  }

  async function geriYuklemeyiBaslat() {
    setIleti(null);
    setHata(null);
    const secilen = await open({ multiple: false, directory: false, filters: YEDEK_SUZGECI });
    const yol = Array.isArray(secilen) ? secilen[0] : secilen;
    if (!yol) return;
    try {
      setOnay({ yol, ozet: await yedekOzeti(yol) });
    } catch (e) {
      setHata(hataMetni(e));
    }
  }

  async function geriYukleOnayla() {
    if (!onay) return;
    setCalisiyor(true);
    try {
      const guvenlik = await geriYukle(onay.yol);
      setOnay(null);
      onGeriYuklendi?.(guvenlik);
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setCalisiyor(false);
    }
  }

  return (
    <section className="max-w-2xl space-y-2 border-t border-slate-200 pt-4 text-sm">
      <h2 className="font-semibold">Yedekleme</h2>
      <p className="text-slate-600">
        Soru havuzu ve kayıtlı sınavlar tek bir .hizlitest dosyasına alınır. Dosyayı USB belleğe ya da başka bir yere koyun;
        bilgisayar değişirse buradan geri yükleyebilirsiniz.
      </p>
      {klasor && <p className="break-all text-slate-500">Verileriniz bu klasörde: {klasor}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => void yedekle()} className="rounded bg-teal-700 px-4 py-1.5 text-white">Yedekle</button>
        <button type="button" onClick={() => void geriYuklemeyiBaslat()} className="rounded border px-4 py-1.5">Yedekten geri yükle</button>
      </div>
      {onay && (
        <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3">
          <p>
            Seçilen yedekte {onay.ozet.dersSayisi} ders, {onay.ozet.soruSayisi} soru, {onay.ozet.sinavSayisi} sınav var.
          </p>
          <p className="font-medium">
            Mevcut veriler bu yedekle değiştirilecek. Değiştirmeden önce mevcut verilerin otomatik bir yedeği alınır.
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={calisiyor} onClick={() => void geriYukleOnayla()} className="rounded bg-amber-700 px-4 py-1.5 text-white disabled:opacity-40">Geri yükle</button>
            <button type="button" onClick={() => setOnay(null)} className="rounded border px-4 py-1.5">Vazgeç</button>
          </div>
        </div>
      )}
      {hata && <p role="alert" className="text-red-700">{hata}</p>}
      {ileti && <p className="text-teal-800">{ileti}</p>}
    </section>
  );
}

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
      .catch((e) => setHata(e instanceof Error ? e.message : String(e)));
  }, []);

  async function kaydet() {
    if (!kapak) return;
    setIleti(null);
    setHata(null);
    try {
      await ayarKaydet({ ...kapak, ustSatirlar: satirlar(ust), yonergeler: satirlar(yonerge), sureDakika: sure });
      setIleti("Kaydedildi.");
    } catch (e) {
      setHata(e instanceof Error ? e.message : String(e));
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
