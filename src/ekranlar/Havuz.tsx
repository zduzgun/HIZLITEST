// Soru havuzu: ders ve konu yönetimi, soru listesi, arama, düzenleme, silme ve gruplama.
import { useCallback, useEffect, useMemo, useState } from "react";
import { dersEkle, dersListele, dersYenidenAdlandir, konuEkle, konuListele, konuYenidenAdlandir, soruListele, soruSil } from "../lib/depo";
import { hataMetni } from "../lib/metinler";
import type { Ders, Konu, Soru } from "../lib/tipler";
import AktarmaPaneli from "./AktarmaPaneli";
import SoruDuzenle from "./SoruDuzenle";
import AdDegistirFormu, { type AdDegisen } from "./havuz/AdDegistirFormu";
import DersCubugu from "./havuz/DersCubugu";
import GrupPaneli from "./havuz/GrupPaneli";
import SoruKarti from "./havuz/SoruKarti";
import { useGrupKipi } from "./havuz/useGrupKipi";

const kucukHarf = (s: string) => s.toLocaleLowerCase("tr");
const duzMetin = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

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

  useEffect(() => {
    setKonuSuzgec(null);
  }, [dersId]);

  useEffect(() => {
    void yenile();
  }, [yenile, yenileSinyali]);

  const gorunen = useMemo(() => {
    const aranan = kucukHarf(arama.trim());
    return sorular.filter(
      (s) => (konuSuzgec === null || s.konuId === konuSuzgec) && (!aranan || kucukHarf(duzMetin(s.kokHtml)).includes(aranan)),
    );
  }, [sorular, konuSuzgec, arama]);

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
      {hata && <p role="alert" className="text-sm text-red-700">{hata}</p>}
      {bilgi && <p className="text-sm text-teal-800">{bilgi}</p>}
      {dersler && dersler.length === 0 && <p className="text-slate-600">Önce bir ders ekleyin.</p>}

      {dersId !== null && duzenlenen !== null && (
        <section className="rounded border border-teal-200 bg-teal-50/40 p-4">
          <h2 className="mb-3 font-semibold">{duzenlenen === "yeni" ? "Yeni soru" : "Soruyu düzenle"}</h2>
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
        <section className="rounded border border-teal-200 bg-teal-50/40 p-4">
          <h2 className="mb-3 font-semibold">Word'den soru aktar</h2>
          <AktarmaPaneli
            dersId={dersId}
            konular={konular}
            onBitti={(n) => { setAktarmaAcik(false); setBilgi(`${n} soru havuza eklendi.`); void yenile(); }}
            onKapat={() => setAktarmaAcik(false)}
          />
        </section>
      )}

      {dersId !== null && grup.acik && (
        <GrupPaneli
          secimSayisi={grup.secim.length}
          metin={grup.metin}
          onMetin={grup.setMetin}
          onOlustur={() => void grup.olustur(gorunen)}
          onVazgec={grup.kapat}
        />
      )}

      {dersId !== null && duzenlenen === null && !aktarmaAcik && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setDuzenlenen("yeni")} className="rounded bg-teal-700 px-3 py-1.5 text-white">Yeni soru</button>
            <button type="button" onClick={() => { setBilgi(null); setAktarmaAcik(true); }} className="rounded border border-teal-700 px-3 py-1.5 text-teal-800">Word'den aktar</button>
            {!grup.acik && <button type="button" onClick={grup.ac} className="rounded border px-3 py-1.5 text-sm">Grup yap</button>}
            <select aria-label="Konu süzgeci" value={konuSuzgec ?? ""} onChange={(e) => setKonuSuzgec(e.target.value ? Number(e.target.value) : null)} className="rounded border px-2 py-1 text-sm">
              <option value="">Tüm konular</option>
              {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
            </select>
            {konuSuzgec !== null && (
              <button
                type="button"
                onClick={() => setAdDegisen({ tur: "konu", id: konuSuzgec, ad: konuAdi(konuSuzgec) })}
                className="rounded border px-2 py-1 text-sm"
              >
                Konunun adını değiştir
              </button>
            )}
            <input aria-label="Soru ara" placeholder="Soru kökünde ara" value={arama} onChange={(e) => setArama(e.target.value)} className="rounded border px-2 py-1 text-sm" />
            <span className="text-sm text-slate-500">{gorunen.length} / {sorular.length} soru</span>
          </div>

          <div className="space-y-2">
            {gorunen.map((s, i) => (
              <SoruKarti
                key={s.id}
                soru={s}
                sira={i + 1}
                konuAdi={konuAdi(s.konuId)}
                grupKipi={grup.acik}
                grupSecili={grup.secim.includes(s.id)}
                onGrupSec={(secili) => grup.sec(s.id, secili)}
                onDuzenle={() => setDuzenlenen(s)}
                onSil={() => void sil(s)}
                onGrubuCoz={(g) => void grup.coz(g)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
