// Ayarlar > Yedekleme: havuzu .hizlitest dosyasına yedekleme, yedekten geri yükleme ve veri klasörünü gösterme.
import { open, save } from "@tauri-apps/plugin-dialog";
import { useEffect, useState } from "react";
import { HataSimgesi, KlasorSimgesi, OnaySimgesi, UyariSimgesi, YedekSimgesi } from "../bilesenler/Simgeler";
import { geriYukle, veriKlasoruYolu, yedekAl, yedekOzeti, type YedekOzeti } from "../lib/depo";
import { hataMetni } from "../lib/metinler";

const YEDEK_SUZGECI = [{ name: "HIZLITEST yedeği", extensions: ["hizlitest"] }];

export default function YedekBolumu({ onGeriYuklendi }: { onGeriYuklendi?: (g: string) => void }) {
  const [ileti, setIleti] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [onay, setOnay] = useState<{ yol: string; ozet: YedekOzeti } | null>(null);
  const [calisiyor, setCalisiyor] = useState(false);
  const [klasor, setKlasor] = useState<string | null>(null);

  useEffect(() => {
    let iptal = false;
    veriKlasoruYolu()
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
    // Önceki seçimin onay kutusu açık kalırsa "Geri yükle" yeni seçilen değil eski yedeği yükler.
    setOnay(null);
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
    <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 text-sm shadow-2xs">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        <YedekSimgesi className="h-4 w-4 text-teal-700" />
        <h2 className="text-base font-semibold text-slate-900">Yedekleme</h2>
      </div>
      <p className="text-slate-600">
        Soru havuzu ve kayıtlı sınavlar tek bir .hizlitest dosyasına alınır. Dosyayı USB belleğe ya da başka bir yere koyun;
        bilgisayar değişirse buradan geri yükleyebilirsiniz.
      </p>
      {klasor && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <KlasorSimgesi className="h-4 w-4 shrink-0 text-slate-500" />
          <p className="break-all">Verileriniz bu klasörde: {klasor}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => void yedekle()}
          className="rounded-lg bg-teal-700 px-4 py-2 font-medium text-white shadow-xs transition hover:bg-teal-800"
        >
          Yedekle
        </button>
        <button
          type="button"
          onClick={() => void geriYuklemeyiBaslat()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Yedekten geri yükle
        </button>
      </div>
      {onay && (
        <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex items-start gap-2">
            <UyariSimgesi className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <p>
                Seçilen yedekte {onay.ozet.dersSayisi} ders, {onay.ozet.soruSayisi} soru, {onay.ozet.sinavSayisi} sınav var.
              </p>
              <p className="font-semibold">
                Mevcut veriler bu yedekle değiştirilecek. Değiştirmeden önce mevcut verilerin otomatik bir yedeği alınır.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={calisiyor}
              onClick={() => void geriYukleOnayla()}
              className="rounded-lg bg-amber-700 px-4 py-1.5 font-medium text-white transition hover:bg-amber-800 disabled:opacity-40"
            >
              Geri yükle
            </button>
            <button
              type="button"
              onClick={() => setOnay(null)}
              className="rounded-lg border border-amber-300 bg-white px-4 py-1.5 font-medium text-amber-950 transition hover:bg-amber-100/60"
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}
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
    </section>
  );
}
