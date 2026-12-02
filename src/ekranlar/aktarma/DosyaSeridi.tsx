// Eklenen dosya ve yapıştırılan metin kaynaklarının üstteki simge şeridi: durum, odaklanma ve kaldırma.
import { DosyaSimgesi, KapatSimgesi } from "../../bilesenler/Simgeler";
import { aktarilabilirSoru } from "../../lib/aktarim/soru-aktarim-onizleme";
import type { Kaynak } from "./KaynakBolumu";

type Ozellikler = {
  kaynaklar: Kaynak[];
  dosyaHatalari: string[];
  okunuyor: number;
  aktifAnahtar: string | null;
  onAktifSec: (anahtar: string | null) => void;
  onKaynakKaldir: (anahtar: string) => void;
  onHataKaldir: (hataMetni: string) => void;
};

export function dosyaSimgeTuru(anahtar: string, ad: string): "word" | "metin" | "yapistirma" {
  if (anahtar.startsWith("yapistirma-")) return "yapistirma";
  if (ad.toLowerCase().endsWith(".txt")) return "metin";
  return "word";
}

export default function DosyaSeridi(p: Ozellikler) {
  if (p.kaynaklar.length === 0 && p.dosyaHatalari.length === 0 && p.okunuyor === 0) {
    return null;
  }

  const toplamSoru = p.kaynaklar.reduce((n, k) => n + k.sorular.length, 0);
  const toplamHazir = p.kaynaklar.reduce((n, k) => n + k.sorular.filter(aktarilabilirSoru).length, 0);
  const toplamSorunlu = toplamSoru - toplamHazir;

  return (
    <div data-testid="dosya-seridi" className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-sm font-semibold text-slate-800">Eklenen kaynaklar</span>
          {p.kaynaklar.length > 0 && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">
              {p.kaynaklar.length} kaynak
            </span>
          )}
          {toplamSoru > 0 && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200">
              {toplamHazir}/{toplamSoru} hazır
            </span>
          )}
          {toplamSorunlu > 0 && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200">
              {toplamSorunlu} sorunlu
            </span>
          )}
        </div>
        {p.aktifAnahtar !== null && (
          <button
            type="button"
            onClick={() => p.onAktifSec(null)}
            className="rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-800 transition hover:bg-teal-50"
          >
            Tümünü göster
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2.5">
        {p.kaynaklar.map((k) => {
          const hazir = k.sorular.filter(aktarilabilirSoru).length;
          const toplam = k.sorular.length;
          const sorunlu = toplam - hazir;
          const aktif = p.aktifAnahtar === k.anahtar;
          const durumMetni =
            toplam === 0
              ? "Soru bulunamadı"
              : sorunlu === 0
                ? `${hazir}/${toplam} hazır`
                : `${hazir}/${toplam} · ${sorunlu} sorunlu`;
          const durumRengi =
            toplam === 0
              ? "text-slate-500"
              : sorunlu === 0
                ? "text-emerald-700"
                : "text-amber-700";

          return (
            <div
              key={k.anahtar}
              className={`group relative flex items-center rounded-xl border transition ${
                aktif
                  ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/30"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
              }`}
            >
              <button
                type="button"
                aria-pressed={aktif}
                onClick={() => p.onAktifSec(aktif ? null : k.anahtar)}
                className="flex items-center gap-2.5 py-2 pr-8 pl-2.5 text-left"
              >
                <DosyaSimgesi tur={dosyaSimgeTuru(k.anahtar, k.ad)} className="h-9 w-9 shrink-0" />
                <div className="min-w-0">
                  <p className="max-w-[11rem] truncate text-sm font-medium text-slate-900" title={k.ad}>
                    {k.ad}
                  </p>
                  <p className={`text-xs font-medium ${durumRengi}`}>{durumMetni}</p>
                </div>
              </button>
              <button
                type="button"
                aria-label={`${k.ad} dosyasını kaldır`}
                onClick={() => p.onKaynakKaldir(k.anahtar)}
                className="absolute top-1.5 right-1.5 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <KapatSimgesi className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        {p.dosyaHatalari.map((h) => (
          <div
            key={h}
            className="relative flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 py-2 pr-8 pl-2.5"
          >
            <DosyaSimgesi tur="hata" className="h-9 w-9 shrink-0" />
            <p className="max-w-[16rem] text-xs font-medium text-rose-800">{h}</p>
            <button
              type="button"
              aria-label="Hata kartını kapat"
              onClick={() => p.onHataKaldir(h)}
              className="absolute top-1.5 right-1.5 rounded-md p-1 text-rose-400 transition hover:bg-rose-100 hover:text-rose-700"
            >
              <KapatSimgesi className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {p.okunuyor > 0 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-teal-300 bg-teal-50/40 px-3 py-2 text-xs font-medium text-teal-800">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal-600" />
            <span>{p.okunuyor} dosya okunuyor…</span>
          </div>
        )}
      </div>
    </div>
  );
}
