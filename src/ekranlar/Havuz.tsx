// Soru havuzu: ders ve konu yönetimi, soru listesi, arama, düzenleme, silme ve gruplama.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AraSimgesi,
  ArtiSimgesi,
  CopSimgesi,
  GrupSimgesi,
  HataSimgesi,
  KalemSimgesi,
  OnaySimgesi,
  YukleSimgesi,
} from "../bilesenler/Simgeler";
import { dersEkle, dersListele, dersYenidenAdlandir, konuEkle, konuListele, konuYenidenAdlandir, soruListele, soruSil } from "../lib/depo";
import { duzMetin } from "../lib/html-metin";
import { hataMetni } from "../lib/metinler";
import type { Ders, Konu, Soru } from "../lib/tipler";
import AktarmaPaneli from "./AktarmaPaneli";
import SoruDuzenle from "./SoruDuzenle";
import AdDegistirFormu, { type AdDegisen } from "./havuz/AdDegistirFormu";
import DersCubugu from "./havuz/DersCubugu";
import GrupPaneli from "./havuz/GrupPaneli";
import SoruKarti from "./havuz/SoruKarti";
import TopluSilPaneli from "./havuz/TopluSilPaneli";
import { useGrupKipi } from "./havuz/useGrupKipi";
import { useTopluSilKipi } from "./havuz/useTopluSilKipi";

const kucukHarf = (s: string) => s.toLocaleLowerCase("tr");

export default function Havuz({ yenile: yenileSinyali = 0 }: { aktif?: boolean; yenile?: number }) {
  const [dersler, setDersler] = useState<Ders[] | null>(null);
  const [dersId, setDersId] = useState<number | null>(null);
  const [konular, setKonular] = useState<Konu[]>([]);
  const [sorular, setSorular] = useState<Soru[]>([]);
  const [konuSuzgec, setKonuSuzgec] = useState<number | null>(null);
  const [arama, setArama] = useState("");
  const [duzenlenen, setDuzenlenen] = useState<Soru | "yeni" | null>(null);
  const [yeniDers, setYeniDers] = useState("");
  const [yeniKonu, setYeniKonu] = useState("");
  const [hata, setHata] = useState<string | null>(null);
  /** Adı değiştirilen kayıt: ders ya da konu. */
  const [adDegisen, setAdDegisen] = useState<AdDegisen | null>(null);
  const [aktarmaAcik, setAktarmaAcik] = useState(false);
  const [bilgi, setBilgi] = useState<string | null>(null);

  const hataYakala = (e: unknown) => setHata(hataMetni(e));

  useEffect(() => {
    dersListele()
      .then((d) => {
        setDersler(d);
        setDersId((onceki) => onceki ?? d[0]?.id ?? null);
      })
      .catch(hataYakala);
  }, [yenileSinyali]);

  const yenile = useCallback(async () => {
    if (dersId === null) return;
    try {
      const [k, s] = await Promise.all([konuListele(dersId), soruListele(dersId)]);
      setKonular(k);
      setSorular(s);
    } catch (e) {
      hataYakala(e);
    }
  }, [dersId]);

  const grup = useGrupKipi(
    dersId,
    (b) => {
      if (b) setBilgi(b);
      void yenile();
    },
    hataYakala,
  );

  const topluSil = useTopluSilKipi(
    (silinenIdler, silinenSayi) => {
      const kume = new Set(silinenIdler);
      setSorular((x) => x.filter((y) => !kume.has(y.id)));
      setBilgi(`${silinenSayi} soru havuzdan silindi.`);
      setHata(null);
    },
    hataYakala,
  );
  const { kapat: topluSilKapat } = topluSil;

  useEffect(() => {
    setKonuSuzgec(null);
    topluSilKapat();
  }, [dersId, topluSilKapat]);

  useEffect(() => {
    void yenile();
  }, [yenile, yenileSinyali]);

  const gorunen = useMemo(() => {
    const aranan = kucukHarf(arama.trim());
    return sorular.filter(
      (s) => (konuSuzgec === null || s.konuId === konuSuzgec) && (!aranan || kucukHarf(duzMetin(s.kokHtml)).includes(aranan)),
    );
  }, [sorular, konuSuzgec, arama]);

  const gorunenSeciliSayi = useMemo(
    () => gorunen.filter((s) => topluSil.secim.includes(s.id)).length,
    [gorunen, topluSil.secim],
  );
  const hepsiSecili = gorunen.length > 0 && gorunenSeciliSayi === gorunen.length;

  async function dersiEkle() {
    try {
      const d = await dersEkle(yeniDers);
      setDersler((x) => [...(x ?? []), d]);
      setDersId(d.id);
      setYeniDers("");
    } catch (e) {
      hataYakala(e);
    }
  }

  async function konuyuEkle() {
    if (dersId === null) return;
    try {
      const k = await konuEkle(dersId, yeniKonu);
      setKonular((x) => [...x, k]);
      setYeniKonu("");
    } catch (e) {
      hataYakala(e);
    }
  }

  async function adiKaydet() {
    if (!adDegisen) return;
    try {
      const yeni = adDegisen.ad.trim();
      if (adDegisen.tur === "ders") {
        await dersYenidenAdlandir(adDegisen.id, yeni);
        setDersler((x) => (x ?? []).map((d) => (d.id === adDegisen.id ? { ...d, ad: yeni } : d)));
      } else {
        await konuYenidenAdlandir(adDegisen.id, yeni);
        setKonular((x) => x.map((k) => (k.id === adDegisen.id ? { ...k, ad: yeni } : k)));
      }
      setAdDegisen(null);
      setHata(null);
    } catch (e) {
      hataYakala(e);
    }
  }

  async function sil(s: Soru) {
    if (!window.confirm("Bu soru havuzdan silinsin mi? Daha önce basılmış sınavlar etkilenmez.")) return;
    try {
      await soruSil(s.id);
      setSorular((x) => x.filter((y) => y.id !== s.id));
    } catch (e) {
      hataYakala(e);
    }
  }

  const konuAdi = (id: number | null) => konular.find((k) => k.id === id)?.ad ?? "Konusuz";

  return (
    <div className="space-y-4">
      <DersCubugu
        dersler={dersler}
        dersId={dersId}
        onDersSec={setDersId}
        onDersAdiniDegistir={() => dersId !== null && setAdDegisen({ tur: "ders", id: dersId, ad: dersler?.find((d) => d.id === dersId)?.ad ?? "" })}
        yeniDers={yeniDers}
        onYeniDers={setYeniDers}
        onDersEkle={() => void dersiEkle()}
        yeniKonu={yeniKonu}
        onYeniKonu={setYeniKonu}
        onKonuEkle={() => void konuyuEkle()}
      />

      {adDegisen && (
        <AdDegistirFormu
          kayit={adDegisen}
          onAd={(ad) => setAdDegisen({ ...adDegisen, ad })}
          onKaydet={() => void adiKaydet()}
          onVazgec={() => setAdDegisen(null)}
        />
      )}
      {hata && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          <HataSimgesi className="h-4 w-4 shrink-0" />
          <span>{hata}</span>
        </p>
      )}
      {bilgi && (
        <p className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-900">
          <OnaySimgesi className="h-4 w-4 shrink-0 text-teal-700" />
          <span>{bilgi}</span>
        </p>
      )}
      {dersler && dersler.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          Önce bir ders ekleyin.
        </div>
      )}

      {dersId !== null && duzenlenen !== null && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 border-b border-slate-100 pb-3 text-base font-semibold text-slate-900">
            {duzenlenen === "yeni" ? "Yeni soru" : "Soruyu düzenle"}
          </h2>
          <SoruDuzenle
            key={duzenlenen === "yeni" ? "yeni" : duzenlenen.id}
            dersId={dersId}
            konular={konular}
            soru={duzenlenen === "yeni" ? null : duzenlenen}
            onKaydedildi={() => { setDuzenlenen(null); void yenile(); }}
            onIptal={() => setDuzenlenen(null)}
          />
        </section>
      )}

      {dersId !== null && aktarmaAcik && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Word'den soru aktar</h2>
          </div>
          <AktarmaPaneli
            dersId={dersId}
            konular={konular}
            onBitti={(n) => { setAktarmaAcik(false); setBilgi(`${n} soru havuza eklendi.`); void yenile(); }}
            onKapat={() => setAktarmaAcik(false)}
          />
        </section>
      )}

      {dersId !== null && duzenlenen === null && !aktarmaAcik && grup.acik && (
        <GrupPaneli
          secimSayisi={grup.secim.length}
          metin={grup.metin}
          onMetin={grup.setMetin}
          onOlustur={() => void grup.olustur(gorunen)}
          onVazgec={grup.kapat}
        />
      )}

      {dersId !== null && duzenlenen === null && !aktarmaAcik && topluSil.acik && (
        <TopluSilPaneli
          seciliSayi={gorunenSeciliSayi}
          gorunenSayi={gorunen.length}
          hepsiSecili={hepsiSecili}
          siliniyor={topluSil.siliniyor}
          onTumunuDegistir={() => topluSil.tumunuDegistir(gorunen)}
          onSil={() => void topluSil.sil(gorunen)}
          onVazgec={topluSil.kapat}
        />
      )}

      {dersId !== null && duzenlenen === null && !aktarmaAcik && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => { topluSil.kapat(); grup.kapat(); setDuzenlenen("yeni"); }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-teal-800"
              >
                <ArtiSimgesi className="h-4 w-4" />
                <span>Yeni soru</span>
              </button>
              <button
                type="button"
                onClick={() => { topluSil.kapat(); grup.kapat(); setBilgi(null); setAktarmaAcik(true); }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-2 text-sm font-medium text-teal-800 transition hover:bg-teal-100"
              >
                <YukleSimgesi className="h-4 w-4" />
                <span>Word'den aktar</span>
              </button>
              {!grup.acik && (
                <button
                  type="button"
                  onClick={() => { topluSil.kapat(); grup.ac(); }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <GrupSimgesi className="h-4 w-4" />
                  <span>Grup yap</span>
                </button>
              )}
              {!topluSil.acik && (
                <button
                  type="button"
                  disabled={sorular.length === 0}
                  onClick={() => { grup.kapat(); setBilgi(null); topluSil.ac(); }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100/70 disabled:opacity-40"
                >
                  <CopSimgesi className="h-4 w-4" />
                  <span>Toplu sil</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Konu süzgeci"
                value={konuSuzgec ?? ""}
                onChange={(e) => setKonuSuzgec(e.target.value ? Number(e.target.value) : null)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="">Tüm konular</option>
                {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
              </select>
              {konuSuzgec !== null && (
                <button
                  type="button"
                  onClick={() => setAdDegisen({ tur: "konu", id: konuSuzgec, ad: konuAdi(konuSuzgec) })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 transition hover:bg-slate-50"
                >
                  <KalemSimgesi className="h-3.5 w-3.5" />
                  <span>Konunun adını değiştir</span>
                </button>
              )}
              <div className="relative">
                <AraSimgesi className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  aria-label="Soru ara"
                  placeholder="Soru kökünde ara"
                  value={arama}
                  onChange={(e) => setArama(e.target.value)}
                  className="w-48 rounded-lg border border-slate-300 bg-slate-50/60 py-1.5 pr-3 pl-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {gorunen.length} / {sorular.length} soru
              </span>
            </div>
          </div>

          {sorular.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              Bu derste henüz soru yok. "Yeni soru" ya da "Word'den aktar" ile soru ekleyebilirsiniz.
            </div>
          ) : gorunen.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
              Süzgece uyan soru bulunamadı.
            </div>
          ) : (
            <div className="space-y-3">
              {gorunen.map((s, i) => (
                <SoruKarti
                  key={s.id}
                  soru={s}
                  sira={i + 1}
                  konuAdi={konuAdi(s.konuId)}
                  grupKipi={grup.acik}
                  grupSecili={grup.secim.includes(s.id)}
                  onGrupSec={(secili) => grup.sec(s.id, secili)}
                  topluSilKipi={topluSil.acik}
                  silSecili={topluSil.secim.includes(s.id)}
                  onSilSec={(secili) => topluSil.sec(s.id, secili)}
                  onDuzenle={() => setDuzenlenen(s)}
                  onSil={() => void sil(s)}
                  onGrubuCoz={(g) => void grup.coz(g)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
