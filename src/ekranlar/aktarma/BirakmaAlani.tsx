// Word aktarma: dosya bırakma / seçme alanı ve soru metni yapıştırma kutusu.
import ZenginMetin from "../../bilesenler/ZenginMetin";

type Ozellikler = {
  okunuyor: number;
  onDosyalarSecildi: (dosyalar: File[]) => void;
  yapistirilan: string;
  onYapistirilanDegis: (html: string) => void;
  onYapistirilaniAyristir: () => void;
};

export default function BirakmaAlani(p: Ozellikler) {
  return (
    <>
      <div
        className="rounded border-2 border-dashed border-slate-300 bg-white p-4 text-sm"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          p.onDosyalarSecildi([...e.dataTransfer.files]);
        }}
      >
        <p className="mb-2 font-medium">Word dosyalarını buraya bırakın ya da seçin (.docx, .doc, .txt). Birden çok dosya olabilir.</p>
        <input
          type="file"
          multiple
          accept=".docx,.doc,.txt"
          aria-label="Word dosyası seç"
          onChange={(e) => {
            p.onDosyalarSecildi([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        {p.okunuyor > 0 && <p className="mt-2 text-slate-500">{p.okunuyor} dosya okunuyor…</p>}
      </div>

      <div className="space-y-2 rounded border border-slate-200 bg-white p-3 text-sm">
        <p className="font-medium">…ya da soruları yapıştırın</p>
        <ZenginMetin etiket="Yapıştırılan sorular" deger={p.yapistirilan} onDegis={p.onYapistirilanDegis} />
        <button
          type="button"
          disabled={!p.yapistirilan.trim()}
          onClick={p.onYapistirilaniAyristir}
          className="rounded border px-3 py-1 disabled:opacity-40"
        >
          Ayrıştır
        </button>
      </div>
    </>
  );
}
