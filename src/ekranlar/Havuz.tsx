// Soru havuzu: ders ve konu yönetimi, soru listesi, arama, düzenleme ve silme.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  dersEkle, dersListele, dersYenidenAdlandir, grupCoz, grupOlustur, konuEkle, konuListele, konuYenidenAdlandir,
  soruListele, soruSil,
} from "../lib/depo";
import ZenginMetin from "../bilesenler/ZenginMetin";
import AktarmaPaneli from "./AktarmaPaneli";
import { guvenliHtml } from "../lib/guvenli-html";
import type { Ders, Konu, Soru } from "../lib/tipler";
import SoruDuzenle, { bosMu } from "./SoruDuzenle";

const kucukHarf = (s: string) => s.toLocaleLowerCase("tr");
const duzMetin = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

function kullanimEtiketi(sira: number | null): string | null {
  if (sira === null) return null;
  return sira === 1 ? "Son sınavda kullanıldı" : `${sira} sınav önce kullanıldı`;
}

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
  const [adDegisen, setAdDegisen] = useState<{ tur: "ders" | "konu"; id: number; ad: string } | null>(null);
  const [aktarmaAcik, setAktarmaAcik] = useState(false);
  const [bilgi, setBilgi] = useState<string | null>(null);
  /** Grup yapma kipi: seçilen soru kimlikleri (liste sırasıyla) ve ortak metin. */
  const [grupKipi, setGrupKipi] = useState(false);
  const [grupSecim, setGrupSecim] = useState<number[]>([]);
  const [grupMetni, setGrupMetni] = useState("");

  const hataYakala = (e: unknown) => setHata(e instanceof Error ? e.message : String(e));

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

  function grupKipiniKapat() {
    setGrupKipi(false);
    setGrupSecim([]);
    setGrupMetni("");
  }

  async function grubuOlustur() {
    if (dersId === null) return;
    try {
      const sirali = gorunen.filter((s) => grupSecim.includes(s.id)).map((s) => s.id);
      await grupOlustur(dersId, grupMetni, sirali);
      grupKipiniKapat();
      setBilgi("Grup kuruldu. Sınavda bu sorular birlikte ve bu sırayla basılır.");
      void yenile();
    } catch (e) {
      hataYakala(e);
    }
  }

  async function grubuCoz(grupId: number) {
    if (!window.confirm("Grup dağıtılsın mı? Sorular havuzda kalır, ortak metin silinir.")) return;
    try {
      await grupCoz(grupId);
      void yenile();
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
      <div className="flex flex-wrap items-end gap-3">
        {dersler && dersler.length > 0 && (
          <label className="text-sm">
            Ders
            <select aria-label="Ders" value={dersId ?? ""} onChange={(e) => setDersId(Number(e.target.value))} className="ml-2 rounded border px-2 py-1">
              {dersler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
            </select>
          </label>
        )}
        {dersId !== null && (
          <button
            type="button"
            onClick={() => setAdDegisen({ tur: "ders", id: dersId, ad: dersler?.find((d) => d.id === dersId)?.ad ?? "" })}
            className="rounded border px-2 py-1 text-sm"
          >
            Dersin adını değiştir
          </button>
        )}
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void dersiEkle(); }}>
          <input aria-label="Yeni ders adı" placeholder="Yeni ders" value={yeniDers} onChange={(e) => setYeniDers(e.target.value)} className="rounded border px-2 py-1 text-sm" />
          <button type="submit" disabled={!yeniDers.trim()} className="rounded border px-2 py-1 text-sm disabled:opacity-40">Ders ekle</button>
        </form>
        {dersId !== null && (
          <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void konuyuEkle(); }}>
            <input aria-label="Yeni konu adı" placeholder="Yeni konu" value={yeniKonu} onChange={(e) => setYeniKonu(e.target.value)} className="rounded border px-2 py-1 text-sm" />
            <button type="submit" disabled={!yeniKonu.trim()} className="rounded border px-2 py-1 text-sm disabled:opacity-40">Konu ekle</button>
          </form>
        )}
      </div>

      {adDegisen && (
        <form className="flex flex-wrap items-center gap-2 rounded border border-amber-200 bg-amber-50 p-2 text-sm" onSubmit={(e) => { e.preventDefault(); void adiKaydet(); }}>
          <span>{adDegisen.tur === "ders" ? "Dersin" : "Konunun"} yeni adı:</span>
          <input aria-label="Yeni ad" value={adDegisen.ad} onChange={(e) => setAdDegisen({ ...adDegisen, ad: e.target.value })} className="rounded border px-2 py-1" />
          <button type="submit" disabled={!adDegisen.ad.trim()} className="rounded bg-teal-700 px-3 py-1 text-white disabled:opacity-40">Adı kaydet</button>
          <button type="button" onClick={() => setAdDegisen(null)} className="rounded border px-3 py-1">Vazgeç</button>
          <span className="text-slate-500">Daha önce kaydedilmiş sınavlar eski adla basılmaya devam eder.</span>
        </form>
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

      {dersId !== null && grupKipi && (
        <section className="space-y-2 rounded border border-teal-200 bg-teal-50/40 p-3 text-sm">
          <p className="font-medium">Grup yap: aşağıdan en az iki soru seçin ve ortak metni (vaka, şekil, tablo) yazın.</p>
          <ZenginMetin etiket="Ortak metin" deger={grupMetni} onDegis={setGrupMetni} />
          <div className="flex items-center gap-2">
            <span>{grupSecim.length} soru seçili</span>
            <button type="button" disabled={grupSecim.length < 2 || bosMu(grupMetni)} onClick={() => void grubuOlustur()} className="rounded bg-teal-700 px-3 py-1 text-white disabled:opacity-40">Grubu oluştur</button>
            <button type="button" onClick={grupKipiniKapat} className="rounded border px-3 py-1">Vazgeç</button>
          </div>
        </section>
      )}

      {dersId !== null && duzenlenen === null && !aktarmaAcik && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setDuzenlenen("yeni")} className="rounded bg-teal-700 px-3 py-1.5 text-white">Yeni soru</button>
            <button type="button" onClick={() => { setBilgi(null); setAktarmaAcik(true); }} className="rounded border border-teal-700 px-3 py-1.5 text-teal-800">Word'den aktar</button>
            {!grupKipi && <button type="button" onClick={() => setGrupKipi(true)} className="rounded border px-3 py-1.5 text-sm">Grup yap</button>}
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
              <article key={s.id} className={`rounded border bg-white p-3 ${s.grupId !== null ? "border-teal-300" : "border-slate-200"}`}>
                {grupKipi && s.grupId === null && (
                  <label className="mb-1 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      aria-label={`Gruba al: soru ${i + 1}`}
                      checked={grupSecim.includes(s.id)}
                      onChange={(e) => setGrupSecim((x) => (e.target.checked ? [...x, s.id] : x.filter((y) => y !== s.id)))}
                    />
                    Gruba al
                  </label>
                )}
                {s.grupId !== null && s.grupSira === 0 && s.grupOrtakHtml && (
                  <div className="mb-2 rounded bg-teal-50 p-2 text-sm" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.grupOrtakHtml) }} />
                )}
                <div className="mb-1 flex flex-wrap gap-2 text-xs text-slate-500">
                  {s.grupId !== null && <span className="rounded bg-teal-700 px-1.5 text-white">Grup</span>}
                  <span>{konuAdi(s.konuId)}</span>
                  <span>{s.secenekler.length} şık</span>
                  {kullanimEtiketi(s.sonKullanimSirasi) && <span className="text-amber-700">{kullanimEtiketi(s.sonKullanimSirasi)}</span>}
                </div>
                <div className="soru-onizleme" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.kokHtml) }} />
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setDuzenlenen(s)} className="rounded border px-2 py-0.5 text-sm">Düzenle</button>
                  <button type="button" onClick={() => void sil(s)} className="rounded border border-red-200 px-2 py-0.5 text-sm text-red-700">Sil</button>
                  {s.grupId !== null && (
                    <button type="button" onClick={() => void grubuCoz(s.grupId!)} className="rounded border px-2 py-0.5 text-sm">Grubu çöz</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
