// Ayarlar > Yedekleme: havuzu .hizlitest dosyasına yedekleme, yedekten geri yükleme ve veri klasörünü gösterme.
import { useEffect, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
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
