'use client';

import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useRef, useState } from 'react';
import type { RichNode } from '@/features/quizzes/types';
import { uploadQuestionImage } from './images';

type Props = {
  id: string;
  label: string;
  value: RichNode | null;
  onChange: (doc: RichNode, text: string) => void;
  minHeight?: number;
  allowImage?: boolean;
  placeholder?: string;
};

function Btn({ on, label, onClick, children, disabled }: { on?: boolean; label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={on} disabled={disabled} onClick={onClick}
            className={`flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-sm font-semibold disabled:opacity-40 ${on ? 'bg-brand text-white' : 'text-ink hover:bg-[#ecebf3]'}`}>
      {children}
    </button>
  );
}

function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  return /^https?:\/\/[^\s]+$/i.test(withScheme) ? withScheme : null;
}

export function RichTextEditor({ id, label, value, onChange, minHeight = 120, allowImage, placeholder }: Props) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [3] },
        codeBlock: false, code: false, blockquote: false, horizontalRule: false, strike: false,
        link: { openOnClick: false, autolink: false, HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' } },
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      ...(allowImage ? [Image.configure({ inline: false })] : []),
    ],
    content: value ?? undefined,
    editorProps: {
      attributes: {
        id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': label,
        class: 'prose-editor focus:outline-none',
        style: `min-height:${minHeight}px`,
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as RichNode, editor.getText()),
  });

  if (!editor) return <div className="rounded-xl border border-line-strong bg-white" style={{ minHeight: minHeight + 48 }} />;

  const block = editor.isActive('heading') ? 'h' : 'p';
  const align = (a: string) => editor.isActive({ textAlign: a }) || (a === 'left' && !editor.isActive({ textAlign: 'center' }) && !editor.isActive({ textAlign: 'right' }));

  function applyLink() {
    const url = normalizeUrl(href);
    if (!url) { setNote('Enter a web address that starts with http:// or https://'); return; }
    editor!.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    setLinkOpen(false); setHref(''); setNote('');
  }

  async function addImage(file: File) {
    setUploading(true); setNote('');
    try {
      const { url } = await uploadQuestionImage(file);
      editor!.chain().focus().setImage({ src: url }).run();
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not upload the picture.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="rounded-xl border border-line-strong bg-white focus-within:border-brand">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-1.5">
        <Btn label="Bold" on={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></Btn>
        <Btn label="Italic" on={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></Btn>
        <Btn label="Underline" on={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></Btn>
        <span className="mx-1 h-5 w-px bg-line" />
        <select aria-label="Paragraph style" value={block}
                onChange={(e) => (e.target.value === 'h' ? editor.chain().focus().setHeading({ level: 3 }).run() : editor.chain().focus().setParagraph().run())}
                className="h-8 rounded-md border border-line bg-white px-1.5 text-sm">
          <option value="p">Paragraph</option><option value="h">Heading</option>
        </select>
        <span className="mx-1 h-5 w-px bg-line" />
        <Btn label="Align left" on={align('left')} onClick={() => editor.chain().focus().setTextAlign('left').run()}>⇤</Btn>
        <Btn label="Align center" on={align('center')} onClick={() => editor.chain().focus().setTextAlign('center').run()}>↔</Btn>
        <Btn label="Align right" on={align('right')} onClick={() => editor.chain().focus().setTextAlign('right').run()}>⇥</Btn>
        <span className="mx-1 h-5 w-px bg-line" />
        <Btn label="Bulleted list" on={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>•</Btn>
        <Btn label="Numbered list" on={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>1.</Btn>
        <Btn label="Link" on={editor.isActive('link')} onClick={() => { setLinkOpen((o) => !o); setHref(editor.getAttributes('link').href ?? ''); }}>🔗</Btn>
        {allowImage && (
          <>
            <Btn label="Insert picture" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? '…' : '🖼'}</Btn>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Choose a picture"
                   onChange={(e) => e.target.files?.[0] && addImage(e.target.files[0])} />
          </>
        )}
      </div>
      {linkOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-cream px-2 py-2">
          <input value={href} onChange={(e) => setHref(e.target.value)} placeholder="https://example.com" aria-label="Link address"
                 onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } }}
                 className="h-9 min-w-0 flex-1 rounded-md border border-line-strong px-2.5 text-sm" />
          <button type="button" onClick={applyLink} className="h-9 rounded-md bg-brand px-3 text-sm font-semibold text-white">Apply</button>
          <button type="button" onClick={() => { editor.chain().focus().unsetLink().run(); setLinkOpen(false); }} className="h-9 rounded-md border border-line-strong bg-white px-3 text-sm">Remove link</button>
        </div>
      )}
      {note && <p role="alert" className="border-b border-line bg-[#fde2e4] px-3 py-1.5 text-sm text-danger">{note}</p>}
      <div className="relative px-3.5 py-3 text-[15px]">
        {placeholder && editor.isEmpty && <span aria-hidden className="pointer-events-none absolute left-3.5 top-3 text-[#6b6985]">{placeholder}</span>}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
