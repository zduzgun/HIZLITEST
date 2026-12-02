// Word aktarma: dosya bırakma / seçme alanı ve soru metni yapıştırma kutusu.
import { useState } from "react";
import { YukleSimgesi } from "../../bilesenler/Simgeler";
import ZenginMetin from "../../bilesenler/ZenginMetin";

type Ozellikler = {
  okunuyor: number;
  onDosyalarSecildi: (dosyalar: File[]) => void;
  yapistirilan: string;
  onYapistirilanDegis: (html: string) => void;
  onYapistirilaniAyristir: () => void;
};

export default function BirakmaAlani(p: Ozellikler) {
  const [surukleniyor, setSurukleniyor] = useState(false);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center text-sm transition ${
          surukleniyor
            ? "border-teal-600 bg-teal-50/70"
            : "border-slate-300 bg-slate-50/60 hover:border-teal-500/70 hover:bg-teal-50/30"
        }`}
        onDragEnter={(e) => {
          e.preventDefault();
          setSurukleniyor(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setSurukleniyor(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setSurukleniyor(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setSurukleniyor(false);
          p.onDosyalarSecildi([...e.dataTransfer.files]);
        }}
      >
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-100 text-teal-800">
          <YukleSimgesi className="h-5 w-5" />
        </div>
        <p className="mb-2 max-w-sm font-medium text-slate-800">
          Word dosyalarını buraya bırakın ya da seçin (.docx, .doc, .txt). Birden çok dosya olabilir.
        </p>
        <div className="mb-4 flex flex-wrap justify-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500">
          <span className="rounded bg-white px-2 py-0.5 ring-1 ring-slate-200">.DOCX</span>
          <span className="rounded bg-white px-2 py-0.5 ring-1 ring-slate-200">.DOC</span>
          <span className="rounded bg-white px-2 py-0.5 ring-1 ring-slate-200">.TXT</span>
        </div>
        <label className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-teal-800 focus-within:ring-2 focus-within:ring-teal-600 focus-within:ring-offset-2">
          <YukleSimgesi className="h-4 w-4" />
          <span>Dosya seç</span>
          <input
            type="file"
            multiple
            accept=".docx,.doc,.txt"
            aria-label="Word dosyası seç"
            className="sr-only"
            onChange={(e) => {
              p.onDosyalarSecildi([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>
        {p.okunuyor > 0 && <p className="mt-3 text-xs font-medium text-teal-800">{p.okunuyor} dosya okunuyor…</p>}
      </div>

      <div className="flex flex-col justify-between space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div className="space-y-2">
          <p className="font-medium text-slate-800">…ya da soruları yapıştırın</p>
          <ZenginMetin etiket="Yapıştırılan sorular" deger={p.yapistirilan} onDegis={p.onYapistirilanDegis} />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!p.yapistirilan.trim()}
            onClick={p.onYapistirilaniAyristir}
            className="rounded-lg border border-teal-700 bg-teal-50 px-4 py-1.5 font-medium text-teal-800 transition hover:bg-teal-100 disabled:opacity-40"
          >
            Ayrıştır
          </button>
        </div>
      </div>
    </div>
  );
}
