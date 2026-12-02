// Word havuzu: birden çok Word dosyası ya da yapıştırılan metin -> önizleme -> onaylanan sorular havuza.
import { useMemo, useRef, useState } from "react";
import { HataSimgesi } from "../bilesenler/Simgeler";
import { htmliOku, wordDosyasiniOku, type DosyaOkumaSonucu } from "../lib/aktarim/dosya-oku";
import { onizdenSoruGirdisi } from "../lib/aktarim/kayda-cevir";
import { kayitPlaniKur } from "../lib/aktarim/kayit-plani";
import { aktarilabilirSoru, dogruSeciminiUygula, sikSabitliginiUygula, type OnizSoru } from "../lib/aktarim/soru-aktarim-onizleme";
import { resimPngYap, sorulariTopluKaydet } from "../lib/depo";
import { hataMetni } from "../lib/metinler";
import type { Konu } from "../lib/tipler";
import BirakmaAlani from "./aktarma/BirakmaAlani";
import DosyaSeridi from "./aktarma/DosyaSeridi";
import KaynakBolumu, { type Kaynak } from "./aktarma/KaynakBolumu";

type Ozellikler = {
  dersId: number;
  konular: Konu[];
  onBitti: (eklenen: number) => void;
  onKapat: () => void;
};

function kaynakYap(anahtar: string, sonuc: Extract<DosyaOkumaSonucu, { ok: true }>): Kaynak {
  return {
    anahtar,
    ad: sonuc.ad,
    sorular: sonuc.sorular,
    secili: sonuc.sorular.map(aktarilabilirSoru),
    uyarilar: sonuc.uyarilar,
    grupSakla: {},
  };
}

export default function AktarmaPaneli({ dersId, konular, onBitti, onKapat }: Ozellikler) {
  const [kaynaklar, setKaynaklar] = useState<Kaynak[]>([]);
  const [dosyaHatalari, setDosyaHatalari] = useState<string[]>([]);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [okunuyor, setOkunuyor] = useState(0);
  const [yapistirilan, setYapistirilan] = useState("");
  const [yapistirmaSayaci, setYapistirmaSayaci] = useState(0);
  const [konuId, setKonuId] = useState<number | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [aktifAnahtar, setAktifAnahtar] = useState<string | null>(null);

  /** Listelenen ya da okunmakta olan dosyalar; okuma başlamadan eşzamanlı güncellenir (yarışa karşı). */
  const gorulen = useRef(new Set<string>());
  const dosyaAnahtari = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

  async function dosyalariEkle(dosyalar: File[]) {
    setBilgi(null);
    const yeni: File[] = [];
    const tekrar: string[] = [];
    for (const f of dosyalar) {
      const anahtar = dosyaAnahtari(f);
      if (gorulen.current.has(anahtar)) tekrar.push(f.name);
      else {
        gorulen.current.add(anahtar);
        yeni.push(f);
      }
    }
    if (tekrar.length) setBilgi(`${tekrar.join(", ")} zaten listede.`);
    if (!yeni.length) return;
    setOkunuyor((n) => n + yeni.length);
    const sonuclar = await Promise.all(yeni.map((f) => wordDosyasiniOku(f, resimPngYap)));
    setOkunuyor((n) => n - yeni.length);
    const eklenecek: Kaynak[] = [];
    const hatalar: string[] = [];
    sonuclar.forEach((s, i) => {
      const f = yeni[i];
      if (s.ok) eklenecek.push(kaynakYap(dosyaAnahtari(f), s));
      else {
        hatalar.push(`${s.ad}: ${s.hata}`);
        gorulen.current.delete(dosyaAnahtari(f)); // düzeltilip yeniden denenebilsin
      }
    });
    setKaynaklar((k) => [...k, ...eklenecek]);
    setDosyaHatalari((h) => [...h, ...hatalar]);
  }

  function yapistirilaniAyristir() {
    const sira = yapistirmaSayaci + 1;
    const sonuc = htmliOku(`Yapıştırılan metin ${sira}`, yapistirilan);
    setYapistirmaSayaci(sira);
    if (sonuc.ok) {
      setKaynaklar((k) => [...k, kaynakYap(`yapistirma-${sira}`, sonuc)]);
      setYapistirilan("");
    } else setDosyaHatalari((h) => [...h, `${sonuc.ad}: ${sonuc.hata}`]);
  }

  function kaynakKaldir(anahtar: string) {
    gorulen.current.delete(anahtar);
    setKaynaklar((liste) => liste.filter((k) => k.anahtar !== anahtar));
    setAktifAnahtar((onceki) => (onceki === anahtar ? null : onceki));
    setBilgi(null);
  }

  function hataKaldir(hataMetniSil: string) {
    setDosyaHatalari((liste) => liste.filter((h) => h !== hataMetniSil));
  }

  function kaynakGuncelle(ki: number, degis: (k: Kaynak) => Kaynak) {
    setKaynaklar((liste) => liste.map((k, i) => (i === ki ? degis(k) : k)));
  }

  function soruGuncelle(ki: number, si: number, degis: (s: OnizSoru) => OnizSoru) {
    kaynakGuncelle(ki, (x) => ({ ...x, sorular: x.sorular.map((y, j) => (j === si ? degis(y) : y)) }));
  }

  function kaynakTumunuSec(ki: number, secili: boolean) {
    kaynakGuncelle(ki, (k) => ({
      ...k,
      secili: k.sorular.map((s) => secili && aktarilabilirSoru(s)),
    }));
  }

  /** Kaydedilecek sorular ve grup tanımları. */
  const { satirlar, gruplar } = useMemo(() => kayitPlaniKur(kaynaklar), [kaynaklar]);

  async function kaydet() {
    setHata(null);
    setKaydediliyor(true);
    try {
      // Gruplar istekteki girdi sırasına göre tanımlanır; sorular ve gruplar Rust'ta tek işlemde yazılır.
      const idler = await sorulariTopluKaydet(
        satirlar.map(({ soru, grupsuz }) => onizdenSoruGirdisi(soru, dersId, konuId, grupsuz)),
        gruplar,
      );
      onBitti(idler.length);
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setKaydediliyor(false);
    }
  }

  const gosterilenKaynaklar = kaynaklar
    .map((k, ki) => ({ k, ki }))
    .filter(({ k }) => aktifAnahtar === null || k.anahtar === aktifAnahtar);

  return (
    <div className="space-y-4">
      <DosyaSeridi
        kaynaklar={kaynaklar}
        dosyaHatalari={dosyaHatalari}
        okunuyor={okunuyor}
        aktifAnahtar={aktifAnahtar}
        onAktifSec={setAktifAnahtar}
        onKaynakKaldir={kaynakKaldir}
        onHataKaldir={hataKaldir}
      />

      <BirakmaAlani
        okunuyor={okunuyor}
        onDosyalarSecildi={(dosyalar) => void dosyalariEkle(dosyalar)}
        yapistirilan={yapistirilan}
        onYapistirilanDegis={setYapistirilan}
        onYapistirilaniAyristir={yapistirilaniAyristir}
      />

      {bilgi && (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{bilgi}</p>
      )}

      {gosterilenKaynaklar.map(({ k, ki }) => (
        <KaynakBolumu
          key={k.anahtar}
          kaynak={k}
          kaynakIndex={ki}
          onGrupSaklaDegis={(a, sakla) => kaynakGuncelle(ki, (x) => ({ ...x, grupSakla: { ...x.grupSakla, [a]: sakla } }))}
          onSeciliDegis={(si, secili) => kaynakGuncelle(ki, (x) => ({ ...x, secili: x.secili.map((v, j) => (j === si ? secili : v)) }))}
          onTumunuSec={(secili) => kaynakTumunuSec(ki, secili)}
          onSikSabitDegis={(si, sabit) => soruGuncelle(ki, si, (y) => sikSabitliginiUygula(y, sabit))}
          onDogruSec={(si, secenekIndex) => soruGuncelle(ki, si, (y) => dogruSeciminiUygula(y, secenekIndex))}
        />
      ))}

      {hata && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          <HataSimgesi className="h-4 w-4 shrink-0" />
          <span>{hata}</span>
        </p>
      )}

      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 text-sm shadow-sm backdrop-blur">
        <label className="flex items-center gap-2 font-medium text-slate-700">
          Konu
          <select
            aria-label="Konu"
            value={konuId ?? ""}
            onChange={(e) => setKonuId(e.target.value ? Number(e.target.value) : null)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          >
            <option value="">(konusuz)</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={satirlar.length === 0 || kaydediliyor}
            onClick={() => void kaydet()}
            className="rounded-lg bg-teal-700 px-4 py-2 font-medium text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-40"
          >
            Seçili {satirlar.length} soruyu havuza ekle
          </button>
          <button
            type="button"
            onClick={onKapat}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Vazgeç
          </button>
        </div>
      </div>
    </div>
  );
}
