// Zengin metin kutusu (TipTap): kalın, altı çizili, italik, alt/üst simge, tablo ve yapıştırılan resim.
// Resimler data: adresi olarak HTML'in içinde kalır.
import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { yapistirilacakResim } from "../lib/yapistirma";

type Ozellikler = {
  etiket: string;
  deger: string;
  onDegis: (html: string) => void;
  kucuk?: boolean;
};

function Dugme(p: { etiket: string; aktif?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={p.etiket}
      aria-label={p.etiket}
      onMouseDown={(e) => e.preventDefault()}
      onClick={p.onClick}
      className={`min-w-7 rounded px-1.5 py-0.5 text-sm ${p.aktif ? "bg-teal-700 text-white" : "hover:bg-slate-200"}`}
    >
      {p.children}
    </button>
  );
}

export default function ZenginMetin({ etiket, deger, onDegis, kucuk }: Ozellikler) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, heading: false, codeBlock: false, code: false, blockquote: false, horizontalRule: false }),
      Subscript,
      Superscript,
      Image.configure({ allowBase64: true, inline: false }),
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: deger,
    editorProps: {
      attributes: { "aria-label": etiket, class: `prose-soru px-2 py-1.5 outline-none ${kucuk ? "min-h-8" : "min-h-24"}` },
      handlePaste: (gorunum, olay) => {
        const pano = olay.clipboardData;
        const dosya = pano ? yapistirilacakResim({ files: [...pano.files], types: [...pano.types] }) : null;
        if (!dosya) return false;
        const okuyucu = new FileReader();
        okuyucu.onload = () => {
          const { schema } = gorunum.state;
          const dugum = schema.nodes.image.create({ src: String(okuyucu.result) });
          gorunum.dispatch(gorunum.state.tr.replaceSelectionWith(dugum));
        };
        okuyucu.readAsDataURL(dosya);
        return true;
      },
    },
    onUpdate: ({ editor }) => onDegis(editor.getHTML()),
  });

  // Dışarıdan farklı bir değer gelirse (başka soruya geçiş) içeriği güncelle.
  useEffect(() => {
    if (editor && deger !== editor.getHTML()) editor.commands.setContent(deger, { emitUpdate: false });
  }, [deger, editor]);

  if (!editor) return null;
  return (
    <div className="rounded border border-slate-300 bg-white focus-within:border-teal-600">
      <div className="flex flex-wrap gap-0.5 border-b border-slate-200 bg-slate-50 px-1 py-0.5">
        <Dugme etiket="Kalın" aktif={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
          <b>K</b>
        </Dugme>
        <Dugme etiket="İtalik" aktif={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <i>İ</i>
        </Dugme>
        <Dugme etiket="Altı çizili" aktif={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <u>A</u>
        </Dugme>
        <Dugme etiket="Alt simge" aktif={editor.isActive("subscript")} onClick={() => editor.chain().focus().toggleSubscript().run()}>
          x<sub>2</sub>
        </Dugme>
        <Dugme etiket="Üst simge" aktif={editor.isActive("superscript")} onClick={() => editor.chain().focus().toggleSuperscript().run()}>
          x<sup>2</sup>
        </Dugme>
        {!kucuk && (
          <Dugme etiket="Tablo ekle" onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run()}>
            Tablo
          </Dugme>
        )}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
