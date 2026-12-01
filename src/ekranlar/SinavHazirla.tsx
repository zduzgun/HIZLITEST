// Sınav hazırlama: soru seçimi, rastgele doldurma, kapak bilgileri, kitapçık üretimi ve PDF.
import { useEffect, useMemo, useRef, useState } from "react";
import { ayarGetir, dersListele, konuListele, sinavKaydet, soruListele } from "../lib/depo";
import { evrakPdfleriniKaydet } from "../lib/evrak";
import { guvenliHtml } from "../lib/guvenli-html";
import { YetersizSoruHatasi, rastgeleDoldur } from "../lib/rastgele-doldur";
import { sinavGirdisiHazirla } from "../lib/sinav-girdisi";
import type { Ders, KapakAlanlari, Konu, SinavGirdi, Soru } from "../lib/tipler";
import KapakFormu from "./sinav/KapakFormu";
import RastgeleDoldurFormu from "./sinav/RastgeleDoldurFormu";
import { hataMetni, kullanimEtiketi } from "../lib/metinler";

const bugun = () => new Date().toISOString().slice(0, 10);

type Ozellikler = {
  /** Sekme görünür mü (App tüm ekranları açık tutar). */
  aktif?: boolean;
  /** Sekme her etkinleştiğinde artar; veri yeniden okunur, seçim korunur. */
  yenile?: number;
};

export default function SinavHazirla({ yenile = 0 }: Ozellikler) {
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
  /** Kaydedilen sınav: form kilitlenir, PDF'ler yalnız bu kayıttan yeniden yazılır. */
  const [kaydedilen, setKaydedilen] = useState<SinavGirdi | null>(null);
  const [kayitSayaci, setKayitSayaci] = useState(0);

  // İlk açılışta ve sekme her etkinleştiğinde dersler ve kapak ayarları okunur; seçili ders korunur.
  /** Varsayılan süre yalnız ilk yüklemede forma konur; sonra öğretim üyesinin girdiği süre korunur. */
  const ilkYukleme = useRef(true);
  useEffect(() => {
    // Yalnız güncel isteğin yanıtı uygulanır; eski yanıt varsayılan süreyi kilitlemesin.
    let iptal = false;
    void (async () => {
      try {
        const [d, k] = await Promise.all([dersListele(), ayarGetir()]);
        if (iptal) return;
        setDersler(d);
        setDersId((onceki) => (onceki !== null && d.some((x) => x.id === onceki) ? onceki : d[0]?.id ?? null));
        setVarsayilanKapak(k);
        if (ilkYukleme.current) {
          setSure(k.sureDakika);
          ilkYukleme.current = false;
        }
      } catch (e) {
        if (!iptal) setHata(hataMetni(e));
      }
    })();
    return () => {
      iptal = true;
    };
  }, [yenile]);

  // Ders ya da şık sayısı değişince seçim sıfırlanır.
  useEffect(() => {
    setSecili([]);
  }, [dersId, sikSayisi]);

  // Havuz ders/şık değişince, sekme yeniden açılınca ve sınav kaydedilince okunur; seçim korunur.
  useEffect(() => {
    if (dersId === null) return;
    let iptal = false;
    void (async () => {
      try {
        const [k, s] = await Promise.all([konuListele(dersId), soruListele(dersId, sikSayisi)]);
        if (iptal) return;
        setKonular(k);
        setHavuz(s);
        const varOlan = new Set(s.map((x) => x.id));
        setSecili((secim) => secim.filter((id) => varOlan.has(id)));
      } catch (e) {
        if (!iptal) setHata(hataMetni(e));
      }
    })();
    return () => {
      iptal = true;
    };
  }, [dersId, sikSayisi, yenile, kayitSayaci]);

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
      else setHata(hataMetni(e));
    }
  }

  async function olustur() {
    if (dersId === null || !varsayilanKapak) return;
    setCalisiyor(true);
    setHata(null);
    setBilgi(null);
    try {
      const girdi = sinavGirdisiHazirla({
        dersId,
        sinavAdi,
        tarih,
        sureDakika: sure,
        varsayilanKapak,
        sikSayisi,
        secilenSorular: havuz.filter((s) => seciliSet.has(s.id)),
        kitapcikSayisi,
      });
      await sinavKaydet(girdi);
      setKaydedilen(girdi);
      setKayitSayaci((n) => n + 1);
      await pdfleriYaz(girdi);
    } catch (e) {
      setHata(hataMetni(e));
    } finally {
      setCalisiyor(false);
    }
  }

  /** Kaydedilmiş sınavın PDF'lerini yazar; hata sınav kaydını etkilemez. */
  async function pdfleriYaz(girdi: SinavGirdi) {
    setHata(null);
    setBilgi(null);
    setCalisiyor(true);
    try {
      const sonuc = await evrakPdfleriniKaydet(girdi, dersAd);
      setBilgi(
        sonuc === "tamam"
          ? "Sınav kaydedildi, kitapçıklar ve cevap anahtarı PDF olarak kaydedildi."
          : "Sınav kaydedildi. PDF kaydı yarıda bırakıldı; aşağıdan ya da Sınavlarım sekmesinden tekrar kaydedebilirsiniz.",
      );
    } catch (e) {
      setHata(
        `Sınav kaydedildi; PDF yazılamadı: ${hataMetni(e)}. Aşağıdan ya da Sınavlarım sekmesinden tekrar kaydedebilirsiniz.`,
      );
    } finally {
      setCalisiyor(false);
    }
  }

  function yeniSinav() {
    setKaydedilen(null);
    setSecili([]);
    setSinavAdi("");
    setHata(null);
    setBilgi(null);
  }

  const olusturulamaz = kaydedilen !== null || secili.length === 0 || !sinavAdi.trim() || calisiyor;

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
                  {kullanimEtiketi(s.sonKullanimSirasi) && <span className="ml-2 text-amber-700">{kullanimEtiketi(s.sonKullanimSirasi)}</span>}
                </div>
                <div dangerouslySetInnerHTML={{ __html: guvenliHtml(s.kokHtml) }} />
              </div>
            </label>
          ))}
        </div>
      </section>

      <aside className="space-y-4 text-sm">
        <RastgeleDoldurFormu
          konular={konular}
          konuId={rastgeleKonu}
          onKonu={setRastgeleKonu}
          adet={rastgeleAdet}
          onAdet={setRastgeleAdet}
          haricSonN={haricSonN}
          onHaricSonN={setHaricSonN}
          onDoldur={doldur}
        />

        <KapakFormu
          sinavAdi={sinavAdi}
          onSinavAdi={setSinavAdi}
          tarih={tarih}
          onTarih={setTarih}
          sure={sure}
          onSure={setSure}
          kitapcikSayisi={kitapcikSayisi}
          onKitapcikSayisi={setKitapcikSayisi}
        />

        {hata && <p role="alert" className="text-red-700">{hata}</p>}
        {bilgi && <p className="text-teal-800">{bilgi}</p>}

        <button type="button" disabled={olusturulamaz} onClick={() => void olustur()} className="w-full rounded bg-teal-700 px-4 py-2 font-medium text-white disabled:opacity-40">
          Kitapçıkları oluştur
        </button>
        {kaydedilen && (
          <div className="flex flex-col gap-2">
            <button type="button" disabled={calisiyor} onClick={() => void pdfleriYaz(kaydedilen)} className="rounded border px-4 py-1.5 disabled:opacity-40">
              PDF'leri tekrar kaydet
            </button>
            <button type="button" onClick={yeniSinav} className="rounded border px-4 py-1.5">
              Yeni sınav hazırla
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
