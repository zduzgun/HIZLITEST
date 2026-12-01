// Word havuzu: birden çok Word dosyası ya da yapıştırılan metin -> önizleme -> onaylanan sorular havuza.
import { useMemo, useRef, useState } from "react";
import { htmliOku, wordDosyasiniOku, type DosyaOkumaSonucu } from "../lib/aktarim/dosya-oku";
import { onizdenSoruGirdisi } from "../lib/aktarim/kayda-cevir";
import { kayitPlaniKur } from "../lib/aktarim/kayit-plani";
import { aktarilabilirSoru, dogruSeciminiUygula, sikSabitliginiUygula, type OnizSoru } from "../lib/aktarim/soru-aktarim-onizleme";
import { resimPngYap, sorulariTopluKaydet } from "../lib/depo";
import { hataMetni } from "../lib/metinler";
import type { Konu } from "../lib/tipler";
import BirakmaAlani from "./aktarma/BirakmaAlani";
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

  function kaynakGuncelle(ki: number, degis: (k: Kaynak) => Kaynak) {
    setKaynaklar((liste) => liste.map((k, i) => (i === ki ? degis(k) : k)));
  }

  function soruGuncelle(ki: number, si: number, degis: (s: OnizSoru) => OnizSoru) {
    kaynakGuncelle(ki, (x) => ({ ...x, sorular: x.sorular.map((y, j) => (j === si ? degis(y) : y)) }));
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

  return (
    <div className="space-y-4">
      <BirakmaAlani
        okunuyor={okunuyor}
        onDosyalarSecildi={(dosyalar) => void dosyalariEkle(dosyalar)}
        yapistirilan={yapistirilan}
        onYapistirilanDegis={setYapistirilan}
        onYapistirilaniAyristir={yapistirilaniAyristir}
      />

      {bilgi && <p className="text-sm text-slate-600">{bilgi}</p>}
      {dosyaHatalari.map((h) => <p key={h} className="text-sm text-red-700">{h}</p>)}

      {kaynaklar.map((k, ki) => (
        <KaynakBolumu
          key={k.anahtar}
          kaynak={k}
          kaynakIndex={ki}
          onGrupSaklaDegis={(a, sakla) => kaynakGuncelle(ki, (x) => ({ ...x, grupSakla: { ...x.grupSakla, [a]: sakla } }))}
          onSeciliDegis={(si, secili) => kaynakGuncelle(ki, (x) => ({ ...x, secili: x.secili.map((v, j) => (j === si ? secili : v)) }))}
          onSikSabitDegis={(si, sabit) => soruGuncelle(ki, si, (y) => sikSabitliginiUygula(y, sabit))}
          onDogruSec={(si, secenekIndex) => soruGuncelle(ki, si, (y) => dogruSeciminiUygula(y, secenekIndex))}
        />
      ))}

      {hata && <p role="alert" className="text-sm text-red-700">{hata}</p>}

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50 py-3 text-sm">
        <label>
          Konu
          <select aria-label="Konu" value={konuId ?? ""} onChange={(e) => setKonuId(e.target.value ? Number(e.target.value) : null)} className="ml-2 rounded border px-2 py-1">
            <option value="">(konusuz)</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <button type="button" disabled={satirlar.length === 0 || kaydediliyor} onClick={() => void kaydet()} className="rounded bg-teal-700 px-4 py-1.5 text-white disabled:opacity-40">
          Seçili {satirlar.length} soruyu havuza ekle
        </button>
        <button type="button" onClick={onKapat} className="rounded border px-4 py-1.5">Vazgeç</button>
      </div>
    </div>
  );
}
