// Word havuzu: birden çok Word dosyası ya da yapıştırılan metin -> önizleme -> onaylanan sorular havuza.
import { useMemo, useRef, useState } from "react";
import ZenginMetin from "../bilesenler/ZenginMetin";
import { htmliOku, wordDosyasiniOku, type DosyaOkumaSonucu } from "../lib/aktarim/dosya-oku";
import { onizdenSoruGirdisi } from "../lib/aktarim/kayda-cevir";
import { aktarilabilirSoru, dogruSeciminiUygula, sikSabitliginiUygula, type OnizSoru } from "../lib/aktarim/soru-aktarim-onizleme";
import { resimPngYap, sorulariTopluKaydet, type GrupTanimi } from "../lib/depo";
import { guvenliHtml, kacisla } from "../lib/guvenli-html";
import { HARFLER } from "../lib/kitapcik";
import type { Konu } from "../lib/tipler";
import { hataMetni } from "../lib/metinler";

type Ozellikler = {
  dersId: number;
  konular: Konu[];
  onBitti: (eklenen: number) => void;
  onKapat: () => void;
};

type Kaynak = {
  anahtar: string;
  ad: string;
  sorular: OnizSoru[];
  secili: boolean[];
  uyarilar: string[];
  /** Ortak metin aralığı ("ilk-son") -> grup olarak saklansın mı (varsayılan evet). */
  grupSakla: Record<string, boolean>;
};

const aralikAnahtari = (s: OnizSoru) => (s.ortak ? `${s.ortak.ilk}-${s.ortak.son}` : null);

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

  /** Kaydedilecek sorular ve hangilerinin grup olarak saklanacağı. */
  const plan = useMemo(() => {
    const satirlar: { s: OnizSoru; grup: string | null; ortakHtml: string | null }[] = [];
    kaynaklar.forEach((k, ki) => {
      const seciliSayisi = new Map<string, number>();
      k.sorular.forEach((s, si) => {
        const a = aralikAnahtari(s);
        if (a && k.secili[si] && aktarilabilirSoru(s)) seciliSayisi.set(a, (seciliSayisi.get(a) ?? 0) + 1);
      });
      k.sorular.forEach((s, si) => {
        if (!k.secili[si] || !aktarilabilirSoru(s)) return;
        const a = aralikAnahtari(s);
        const grupta = a !== null && k.grupSakla[a] !== false && (seciliSayisi.get(a) ?? 0) >= 2;
        satirlar.push({ s, grup: grupta ? `${ki}:${a}` : null, ortakHtml: grupta ? s.ortak!.html : null });
      });
    });
    return satirlar;
  }, [kaynaklar]);

  async function kaydet() {
    setHata(null);
    setKaydediliyor(true);
    try {
      // Gruplar istekteki girdi sırasına göre tanımlanır; sorular ve gruplar Rust'ta tek işlemde yazılır.
      const gruplar = new Map<string, GrupTanimi>();
      plan.forEach((p, i) => {
        if (!p.grup) return;
        const g = gruplar.get(p.grup) ?? { ortakHtml: p.ortakHtml!, indeksler: [] };
        g.indeksler.push(i);
        gruplar.set(p.grup, g);
      });
      const idler = await sorulariTopluKaydet(
        plan.map((p) => onizdenSoruGirdisi(p.s, dersId, konuId, p.grup === null)),
        [...gruplar.values()],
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
      <div
        className="rounded border-2 border-dashed border-slate-300 bg-white p-4 text-sm"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void dosyalariEkle([...e.dataTransfer.files]);
        }}
      >
        <p className="mb-2 font-medium">Word dosyalarını buraya bırakın ya da seçin (.docx, .doc, .txt). Birden çok dosya olabilir.</p>
        <input type="file" multiple accept=".docx,.doc,.txt" aria-label="Word dosyası seç" onChange={(e) => { void dosyalariEkle([...(e.target.files ?? [])]); e.target.value = ""; }} />
        {okunuyor > 0 && <p className="mt-2 text-slate-500">{okunuyor} dosya okunuyor…</p>}
      </div>

      <div className="space-y-2 rounded border border-slate-200 bg-white p-3 text-sm">
        <p className="font-medium">…ya da soruları yapıştırın</p>
        <ZenginMetin etiket="Yapıştırılan sorular" deger={yapistirilan} onDegis={setYapistirilan} />
        <button type="button" disabled={!yapistirilan.trim()} onClick={yapistirilaniAyristir} className="rounded border px-3 py-1 disabled:opacity-40">Ayrıştır</button>
      </div>

      {bilgi && <p className="text-sm text-slate-600">{bilgi}</p>}
      {dosyaHatalari.map((h) => <p key={h} className="text-sm text-red-700">{h}</p>)}

      {kaynaklar.map((k, ki) => {
        const baslikId = `kaynak-${ki}`;
        const aktarilabilir = k.sorular.filter(aktarilabilirSoru).length;
        const gosterilenAralik = new Set<string>();
        return (
          <section key={k.anahtar} aria-labelledby={baslikId} className="space-y-2">
            <h3 id={baslikId} className="font-semibold">
              {k.ad} · {k.sorular.length} soru, {aktarilabilir} aktarılabilir
            </h3>
            {k.uyarilar.map((u) => <p key={u} className="text-sm text-amber-700">{u}</p>)}
            {k.sorular.length === 0 && <p className="text-sm text-slate-600">Bu dosyada numaralı soru bulunamadı.</p>}
            {k.sorular.map((s, si) => {
              const a = aralikAnahtari(s);
              const grupBasi = a !== null && !gosterilenAralik.has(a);
              if (a) gosterilenAralik.add(a);
              return (
                <div key={`${s.no}-${si}`} className="space-y-2">
                  {grupBasi && s.ortak && (
                    <div className="rounded border border-teal-200 bg-teal-50/50 p-2 text-sm">
                      <label className="flex items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={k.grupSakla[a!] !== false}
                          onChange={(e) => kaynakGuncelle(ki, (x) => ({ ...x, grupSakla: { ...x.grupSakla, [a!]: e.target.checked } }))}
                          aria-label={`${s.ortak.ilk}-${s.ortak.son}. sorular grup olarak saklansın`}
                        />
                        {s.ortak.ilk}-{s.ortak.son}. sorular grup olarak saklansın (ortak metin bir kez basılır)
                      </label>
                      <div className="mt-1" dangerouslySetInnerHTML={{ __html: guvenliHtml(s.ortak.html) }} />
                    </div>
                  )}
                  <article className={`rounded border p-3 text-sm ${aktarilabilirSoru(s) ? "border-slate-200 bg-white" : "border-red-200 bg-red-50/40"}`}>
                    <label className="mb-1 flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        aria-label={`Aktar: soru ${s.no}`}
                        disabled={!aktarilabilirSoru(s)}
                        checked={k.secili[si] && aktarilabilirSoru(s)}
                        onChange={(e) => kaynakGuncelle(ki, (x) => ({ ...x, secili: x.secili.map((v, j) => (j === si ? e.target.checked : v)) }))}
                      />
                      Soru {s.no}
                    </label>
                    <label className="mb-1 flex items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        aria-label={`Şıkların yeri sabit: soru ${s.no}`}
                        checked={s.siklariSabit}
                        onChange={(e) => kaynakGuncelle(ki, (x) => ({ ...x, sorular: x.sorular.map((y, j) => (j === si ? sikSabitliginiUygula(y, e.target.checked) : y)) }))}
                      />
                      Şıkların yeri sabit kalsın (kitapçıklarda karıştırılmaz)
                    </label>
                    {/* Ortak metin grup kutusunda gösterildiği için kökte yalnız sorunun kendisi görünür. */}
                    <div dangerouslySetInnerHTML={{ __html: guvenliHtml((s.ortak ? s.ortaksizKokHtml : undefined) ?? s.kokHtml ?? `<p>${kacisla(s.kok)}</p>`) }} />
                    <div className="mt-1 space-y-0.5">
                      {s.secenekler.map((metin, i) => (
                        <label key={i} className="flex items-start gap-2">
                          <input
                            type="radio"
                            name={`dogru-${ki}-${si}`}
                            aria-label={`${HARFLER[i]} doğru`}
                            checked={s.dogruIndex === i}
                            onChange={() => kaynakGuncelle(ki, (x) => ({ ...x, sorular: x.sorular.map((y, j) => (j === si ? dogruSeciminiUygula(y, i) : y)) }))}
                          />
                          <span><b>{HARFLER[i]})</b> {metin}</span>
                        </label>
                      ))}
                    </div>
                    {s.uyari && aktarilabilirSoru(s) && <p className="mt-1 text-amber-700">{s.uyari}</p>}
                    {s.aktarimEngelleri.map((e) => <p key={e} className="mt-1 text-red-700">{e}</p>)}
                  </article>
                </div>
              );
            })}
          </section>
        );
      })}

      {hata && <p role="alert" className="text-sm text-red-700">{hata}</p>}

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50 py-3 text-sm">
        <label>
          Konu
          <select aria-label="Konu" value={konuId ?? ""} onChange={(e) => setKonuId(e.target.value ? Number(e.target.value) : null)} className="ml-2 rounded border px-2 py-1">
            <option value="">(konusuz)</option>
            {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        <button type="button" disabled={plan.length === 0 || kaydediliyor} onClick={() => void kaydet()} className="rounded bg-teal-700 px-4 py-1.5 text-white disabled:opacity-40">
          Seçili {plan.length} soruyu havuza ekle
        </button>
        <button type="button" onClick={onKapat} className="rounded border px-4 py-1.5">Vazgeç</button>
      </div>
    </div>
  );
}
