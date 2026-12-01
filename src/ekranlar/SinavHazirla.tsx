// Sınav hazırlama: soru seçimi, rastgele doldurma, kapak bilgileri, kitapçık üretimi ve PDF.
import { useEffect, useMemo, useState } from "react";
import { ayarGetir, dersListele, konuListele, sinavKaydet, soruListele } from "../lib/depo";
import { evrakPdfleriniKaydet } from "../lib/evrak";
import { guvenliHtml } from "../lib/guvenli-html";
import { HARFLER, kitapciklariDerle } from "../lib/kitapcik";
import { YetersizSoruHatasi, rastgeleDoldur } from "../lib/rastgele-doldur";
import type { Ders, EvrakSoru, KapakAlanlari, Konu, SinavGirdi, Soru } from "../lib/tipler";

const bugun = () => new Date().toISOString().slice(0, 10);
const turkceTarih = (iso: string) => iso.split("-").reverse().join(".");

function evrakSorusu(s: Soru): EvrakSoru {
  return {
    kaynakSoruId: s.id,
    kokHtml: s.kokHtml,
    secenekler: s.secenekler,
    siklariKaristirma: s.siklariKaristirma,
    grupAnahtari: s.grupId === null ? null : `g${s.grupId}`,
    grupSira: s.grupSira,
    grupOrtakHtml: s.grupOrtakHtml,
  };
}

export default function SinavHazirla() {
  const [dersler, setDersler] = useState<Ders[]>([]);
  const [dersId, setDersId] = useState<number | null>(null);
  const [sikSayisi, setSikSayisi] = useState<4 | 5>(5);
  const [konular, setKonular] = useState<Konu[]>([]);
  const [havuz, setHavuz] = useState<Soru[]>([]);
  const [secili, setSecili] = useState<number[]>([]);
  const [varsayilanKapak, setVarsayilanKapak] = useState<KapakAlanlari | null>(null);
  const [sinavAdi, setSinavAdi] = useState("");
  const [tarih, setTarih] = useState(bugun());
  const [sure, setSure] = useState(60);
  const [kitapcikSayisi, setKitapcikSayisi] = useState(4);
  const [rastgeleKonu, setRastgeleKonu] = useState<number | null>(null);
  const [rastgeleAdet, setRastgeleAdet] = useState(10);
  const [haricSonN, setHaricSonN] = useState(2);
  const [hata, setHata] = useState<string | null>(null);
  const [bilgi, setBilgi] = useState<string | null>(null);
  const [calisiyor, setCalisiyor] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const [d, k] = await Promise.all([dersListele(), ayarGetir()]);
        setDersler(d);
        setDersId(d[0]?.id ?? null);
        setVarsayilanKapak(k);
        setSure(k.sureDakika);
      } catch (e) {
        setHata(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  useEffect(() => {
    if (dersId === null) return;
    setSecili([]);
    void (async () => {
      try {
        const [k, s] = await Promise.all([konuListele(dersId), soruListele(dersId, sikSayisi)]);
        setKonular(k);
        setHavuz(s);
      } catch (e) {
        setHata(e instanceof Error ? e.message : String(e));
      }
    })();
  }, [dersId, sikSayisi]);

  const seciliSet = useMemo(() => new Set(secili), [secili]);
  const dersAd = dersler.find((d) => d.id === dersId)?.ad ?? "";
  const konuAdi = (id: number | null) => (id === null ? "Tüm konular" : konular.find((k) => k.id === id)?.ad ?? "Konu");

  function degistir(id: number) {
    setSecili((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  }

  function doldur() {
    setHata(null);
    try {
      setSecili(rastgeleDoldur(havuz, secili, [{ konuId: rastgeleKonu, adet: rastgeleAdet }], { haricSonN }));
    } catch (e) {
      if (e instanceof YetersizSoruHatasi) setHata(`${konuAdi(e.konuId)}: ${e.message}`);
      else setHata(e instanceof Error ? e.message : String(e));
    }
  }

  async function olustur() {
    if (dersId === null || !varsayilanKapak) return;
    setCalisiyor(true);
    setHata(null);
    setBilgi(null);
    try {
      const sorular = havuz.filter((s) => seciliSet.has(s.id)).map(evrakSorusu);
      const girdi: SinavGirdi = {
        dersId,
        ad: sinavAdi.trim(),
        tarih,
        sureDakika: sure,
        kapak: { ...varsayilanKapak, sinavAdi: sinavAdi.trim(), tarih: turkceTarih(tarih), sureDakika: sure },
        sikSayisi,
        sorular,
        kitapciklar: kitapciklariDerle(sorular, [...HARFLER.slice(0, kitapcikSayisi)]),
      };
      await sinavKaydet(girdi);
      const sonuc = await evrakPdfleriniKaydet(girdi, dersAd);
      setBilgi(
        sonuc === "tamam"
          ? "Sınav kaydedildi, kitapçıklar ve cevap anahtarı PDF olarak kaydedildi."
          : "Sınav kaydedildi. PDF kaydı yarıda bırakıldı; Sınavlarım sekmesinden yeniden üretebilirsiniz.",
      );
    } catch (e) {
      setHata(e instanceof Error ? e.message : String(e));
    } finally {
      setCalisiyor(false);
    }
  }

  const olusturulamaz = secili.length === 0 || !sinavAdi.trim() || calisiyor;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label>
            Ders
            <select aria-label="Ders" value={dersId ?? ""} onChange={(e) => setDersId(Number(e.target.value))} className="ml-2 rounded border px-2 py-1">
              {dersler.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
            </select>
          </label>
          <label>
            Şık sayısı
            <select aria-label="Şık sayısı" value={sikSayisi} onChange={(e) => setSikSayisi(Number(e.target.value) as 4 | 5)} className="ml-2 rounded border px-2 py-1">
              <option value="5">5</option>
              <option value="4">4</option>
            </select>
          </label>
          <span className="text-slate-500">{secili.length} soru seçili / {havuz.length}</span>
          <button type="button" onClick={() => setSecili([])} className="rounded border px-2 py-0.5">Seçimi temizle</button>
        </div>

        <div className="space-y-1.5">
          {havuz.map((s, i) => (
            <label key={s.id} className={`flex gap-2 rounded border p-2 ${seciliSet.has(s.id) ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white"}`}>
              <input type="checkbox" aria-label={`Seç: ${i + 1}`} checked={seciliSet.has(s.id)} onChange={() => degistir(s.id)} />
              <div className="min-w-0 flex-1">
                <div className="text-xs text-slate-500">
                  {konuAdi(s.konuId)}
                  {s.sonKullanimSirasi !== null && <span className="ml-2 text-amber-700">{s.sonKullanimSirasi === 1 ? "Son sınavda kullanıldı" : `${s.sonKullanimSirasi} sınav önce kullanıldı`}</span>}
                </div>
                <div dangerouslySetInnerHTML={{ __html: guvenliHtml(s.kokHtml) }} />
              </div>
            </label>
          ))}
        </div>
      </section>

      <aside className="space-y-4 text-sm">
        <fieldset className="space-y-2 rounded border p-3">
          <legend className="px-1 font-semibold">Rastgele doldur</legend>
          <label className="block">
            Konu
            <select aria-label="Rastgele konu" value={rastgeleKonu ?? ""} onChange={(e) => setRastgeleKonu(e.target.value ? Number(e.target.value) : null)} className="ml-2 rounded border px-2 py-1">
              <option value="">Tüm konular</option>
              {konular.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
            </select>
          </label>
          <label className="block">
            Soru sayısı
            <input type="number" min={0} aria-label="Rastgele soru sayısı" value={rastgeleAdet} onChange={(e) => setRastgeleAdet(Number(e.target.value))} className="ml-2 w-20 rounded border px-2 py-1" />
          </label>
          <label className="block">
            Son kaç sınavda kullanılanlar hariç
            <input type="number" min={0} aria-label="Son kaç sınavda kullanılanlar hariç" value={haricSonN} onChange={(e) => setHaricSonN(Number(e.target.value))} className="ml-2 w-16 rounded border px-2 py-1" />
          </label>
          <button type="button" onClick={doldur} className="rounded border px-3 py-1">Rastgele doldur</button>
        </fieldset>

        <fieldset className="space-y-2 rounded border p-3">
          <legend className="px-1 font-semibold">Sınav ve kapak</legend>
          <label className="block">
            Sınav adı
            <input aria-label="Sınav adı" value={sinavAdi} onChange={(e) => setSinavAdi(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="block">
            Tarih
            <input type="date" aria-label="Tarih" value={tarih} onChange={(e) => setTarih(e.target.value)} className="ml-2 rounded border px-2 py-1" />
          </label>
          <label className="block">
            Süre (dakika)
            <input type="number" min={1} aria-label="Süre" value={sure} onChange={(e) => setSure(Number(e.target.value))} className="ml-2 w-20 rounded border px-2 py-1" />
          </label>
          <label className="block">
            Kitapçık sayısı
            <select aria-label="Kitapçık sayısı" value={kitapcikSayisi} onChange={(e) => setKitapcikSayisi(Number(e.target.value))} className="ml-2 rounded border px-2 py-1">
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ({HARFLER.slice(0, n).join(", ")})</option>)}
            </select>
          </label>
        </fieldset>

        {hata && <p role="alert" className="text-red-700">{hata}</p>}
        {bilgi && <p className="text-teal-800">{bilgi}</p>}

        <button type="button" disabled={olusturulamaz} onClick={() => void olustur()} className="w-full rounded bg-teal-700 px-4 py-2 font-medium text-white disabled:opacity-40">
          Kitapçıkları oluştur
        </button>
      </aside>
    </div>
  );
}
