'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export type NamedItem = { id: string; name: string; count: number; position?: number };

type Props = {
  table: 'categories' | 'tags' | 'collections';
  title: string;
  hint: string;
  countLabel: string; // e.g. "questions"
  items: NamedItem[];
  maxLength: number;
  reorder?: boolean;
  deleteWarning: string;
};

const friendly = (code?: string, message?: string) =>
  code === '23505' ? 'That name already exists.' : message ?? 'Something went wrong.';

export function NamedListPanel({ table, title, hint, countLabel, items, maxLength, reorder, deleteWarning }: Props) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(fn: () => PromiseLike<{ error: { code?: string; message?: string } | null }>) {
    setBusy(true);
    setError('');
    const { error } = await fn();
    setBusy(false);
    if (error) { setError(friendly(error.code, error.message)); return false; }
    router.refresh();
    return true;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const position = reorder ? Math.max(0, ...items.map((i) => i.position ?? 0)) + 1 : undefined;
    const ok = await run(() => createClient().from(table).insert(reorder ? { name: clean, position } : { name: clean }));
    if (ok) setName('');
  }

  async function rename(id: string) {
    const clean = draft.trim();
    if (!clean) return;
    if (await run(() => createClient().from(table).update({ name: clean }).eq('id', id))) setEditing(null);
  }

  async function remove(id: string) {
    if (await run(() => createClient().from(table).delete().eq('id', id))) setConfirmDelete(null);
  }

  async function move(index: number, dir: -1 | 1) {
    const a = items[index], b = items[index + dir];
    if (!a || !b) return;
    const supabase = createClient();
    await run(async () => {
      const r1 = await supabase.from(table).update({ position: b.position ?? 0 }).eq('id', a.id);
      if (r1.error) return r1;
      return supabase.from(table).update({ position: a.position ?? 0 }).eq('id', b.id);
    });
  }

  const small = 'h-8 rounded-lg border px-2.5 text-xs font-semibold';
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-white p-5" aria-label={title}>
      <div>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{hint}</p>
      </div>

      <form onSubmit={add} className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={maxLength} aria-label={`New ${title.toLowerCase()} name`}
               placeholder="Add a name" className="h-10 min-w-0 flex-1 rounded-[10px] border border-line-strong px-3 text-sm" />
        <button type="submit" disabled={busy || !name.trim()} className="h-10 rounded-[10px] bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">Add</button>
      </form>

      {error && <p role="alert" className="rounded-lg bg-[#fde2e4] px-3 py-2 text-sm text-danger">{error}</p>}

      {items.length === 0 ? (
        <p className="rounded-xl bg-cream p-4 text-sm text-muted">None yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {items.map((it, i) => (
            <li key={it.id} className="flex flex-wrap items-center gap-2 py-2.5">
              {editing === it.id ? (
                <form onSubmit={(e) => { e.preventDefault(); void rename(it.id); }} className="flex min-w-0 flex-1 gap-2">
                  <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={maxLength} autoFocus aria-label="New name"
                         className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong px-2.5 text-sm" />
                  <button type="submit" disabled={busy} className={`${small} border-transparent bg-brand text-white`}>Save</button>
                  <button type="button" onClick={() => setEditing(null)} className={`${small} border-line-strong bg-white`}>Cancel</button>
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1 break-words text-[15px] font-medium">{it.name}</span>
                  <span className="text-xs text-muted">{it.count} {countLabel}</span>
                  {reorder && (
                    <span className="flex gap-1">
                      <button type="button" aria-label={`Move ${it.name} up`} disabled={busy || i === 0} onClick={() => move(i, -1)} className={`${small} w-10 border-line-strong bg-white px-0 disabled:opacity-40`}>▲</button>
                      <button type="button" aria-label={`Move ${it.name} down`} disabled={busy || i === items.length - 1} onClick={() => move(i, 1)} className={`${small} w-10 border-line-strong bg-white px-0 disabled:opacity-40`}>▼</button>
                    </span>
                  )}
                  {confirmDelete === it.id ? (
                    <span className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-[#fde2e4] p-2.5 text-xs text-danger">
                      <span className="min-w-0 flex-1">{deleteWarning}</span>
                      <button type="button" disabled={busy} onClick={() => remove(it.id)} className={`${small} border-transparent bg-danger text-white`}>Delete</button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className={`${small} border-line-strong bg-white text-ink`}>Keep</button>
                    </span>
                  ) : (
                    <span className="flex gap-1.5">
                      <button type="button" onClick={() => { setEditing(it.id); setDraft(it.name); }} className={`${small} border-line-strong bg-white`}>Rename</button>
                      <button type="button" onClick={() => setConfirmDelete(it.id)} className={`${small} border-line-strong bg-white text-danger`}>Delete</button>
                    </span>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
