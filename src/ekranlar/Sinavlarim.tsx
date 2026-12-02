// Kayıtlı sınavlar ve kayıttan (yeniden karıştırmadan) PDF üretimi.
import { useEffect, useState } from "react";
import { HataSimgesi, IndirSimgesi, OnaySimgesi, SinavSimgesi } from "../bilesenler/Simgeler";
import { sinavGetir, sinavListele } from "../lib/depo";
import { evrakPdfleriniKaydet } from "../lib/evrak";
import { hataMetni } from "../lib/metinler";
import type { SinavOzet } from "../lib/tipler";

export default function Sinavlarim({ yenile = 0 }: { aktif?: boolean; yenile?: number }) {
  const [sinavlar, setSinavlar] = useState<SinavOzet[] | null>(null);
  const [ileti, setIleti] = useState<{ id: number; metin: string } | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  useEffect(() => {
    sinavListele().then(setSinavlar).catch((e) => setHata(hataMetni(e)));
  }, [yenile]);

  async function yenidenUret(id: number) {
    setHata(null);
    setIleti(null);
    try {
      const kayit = await sinavGetir(id);
      const sonuc = await evrakPdfleriniKaydet(kayit, kayit.dersAd);
      setIleti({ id, metin: sonuc === "tamam" ? "PDF'ler kaydedildi." : "PDF kaydı yarıda bırakıldı." });
    } catch (e) {
      setHata(hataMetni(e));
    }
  }

  if (sinavlar === null) {
    return hata ? (
      <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        <HataSimgesi className="h-4 w-4 shrink-0" />
        <span>{hata}</span>
      </p>
    ) : null;
  }

  if (sinavlar.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
        Henüz kayıtlı sınav yok.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {hata && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          <HataSimgesi className="h-4 w-4 shrink-0" />
          <span>{hata}</span>
        </p>
      )}
      {sinavlar.map((s) => (
        <article
          key={s.id}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-slate-300"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200">
              <SinavSimgesi className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">{s.ad}</p>
              <p className="mt-0.5 text-sm text-slate-600">
                {s.dersAd} · {s.tarih} · {s.soruSayisi} soru, {s.kitapcikSayisi} kitapçık
              </p>
              {ileti?.id === s.id && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-teal-800">
                  <OnaySimgesi className="h-3.5 w-3.5 shrink-0" />
                  <span>{ileti.metin}</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void yenidenUret(s.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
          >
            <IndirSimgesi className="h-4 w-4" />
            <span>PDF'leri yeniden üret</span>
          </button>
        </article>
      ))}
    </div>
  );
}
