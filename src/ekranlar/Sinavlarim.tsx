// Kayıtlı sınavlar ve kayıttan (yeniden karıştırmadan) PDF üretimi.
import { useEffect, useState } from "react";
import { sinavGetir, sinavListele } from "../lib/depo";
import { evrakPdfleriniKaydet } from "../lib/evrak";
import type { SinavOzet } from "../lib/tipler";

export default function Sinavlarim({ yenile = 0 }: { aktif?: boolean; yenile?: number }) {
  const [sinavlar, setSinavlar] = useState<SinavOzet[] | null>(null);
  const [ileti, setIleti] = useState<{ id: number; metin: string } | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  useEffect(() => {
    sinavListele().then(setSinavlar).catch((e) => setHata(e instanceof Error ? e.message : String(e)));
  }, [yenile]);

  async function yenidenUret(id: number) {
    setHata(null);
    setIleti(null);
    try {
      const kayit = await sinavGetir(id);
      const sonuc = await evrakPdfleriniKaydet(kayit, kayit.dersAd);
      setIleti({ id, metin: sonuc === "tamam" ? "PDF'ler kaydedildi." : "PDF kaydı yarıda bırakıldı." });
    } catch (e) {
      setHata(e instanceof Error ? e.message : String(e));
    }
  }

  if (sinavlar === null) return hata ? <p role="alert" className="text-red-700">{hata}</p> : null;
  if (sinavlar.length === 0) return <p className="text-slate-600">Henüz kayıtlı sınav yok.</p>;

  return (
    <div className="space-y-2">
      {hata && <p role="alert" className="text-sm text-red-700">{hata}</p>}
      {sinavlar.map((s) => (
        <article key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-white p-3">
          <div>
            <p className="font-medium">{s.ad}</p>
            <p className="text-sm text-slate-500">
              {s.dersAd} · {s.tarih} · {s.soruSayisi} soru, {s.kitapcikSayisi} kitapçık
            </p>
            {ileti?.id === s.id && <p className="text-sm text-teal-800">{ileti.metin}</p>}
          </div>
          <button type="button" onClick={() => void yenidenUret(s.id)} className="rounded border px-3 py-1 text-sm">
            PDF'leri yeniden üret
          </button>
        </article>
      ))}
    </div>
  );
}
