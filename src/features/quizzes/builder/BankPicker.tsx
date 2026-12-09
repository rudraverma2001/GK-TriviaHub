'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Opt = { id: string; name: string };
type Row = { id: string; type: 'mcq' | 'one_word'; body_text: string; difficulty: string; category: { name: string } | null };
type Usage = { released: number; draft: number };

const PAGE = 15;
const DIFFS = [['', 'All'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] as const;
const DIFF_STYLE: Record<string, string> = { easy: 'bg-[#dcfce7] text-good', medium: 'bg-[#fef3c7] text-[#92400e]', hard: 'bg-[#fde2e4] text-danger' };

function usageText(u: Usage | undefined) {
  if (!u || u.released + u.draft === 0) return 'Not used in a quiz yet';
  const n = u.released + u.draft;
  const parts = [u.released && `${u.released} released`, u.draft && `${u.draft} draft`].filter(Boolean).join(', ');
  return `Used in ${n} quiz${n === 1 ? '' : 'zes'} · ${parts}`;
}

/** Search the question bank and add questions to the quiz with a click or by dragging a card into the list. */
export function BankPicker({ categories, tags, addedIds, disabled, onAdd, onDragCard, onClose }: {
  categories: Opt[]; tags: Opt[]; addedIds: Set<string>; disabled: boolean;
  onAdd: (id: string) => void; onDragCard: (id: string | null) => void; onClose?: () => void;
}) {
  const [text, setText] = useState('');
  const [diff, setDiff] = useState('');
  const [cat, setCat] = useState('');
  const [tag, setTag] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [usage, setUsage] = useState<Record<string, Usage>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('');

  useEffect(() => { const t = setTimeout(() => { setTerm(text.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [text]);

  useEffect(() => {
    let stale = false;
    (async () => {
      setLoading(true); setError('');
      const supabase = createClient();
      let query = supabase.from('questions')
        .select(`id, type, body_text, difficulty, category:categories(name)${tag ? ', tag_filter:question_tags!inner(tag_id)' : ''}`, { count: 'exact' })
        .eq('in_bank', true).eq('status', 'saved').order('updated_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
      if (term) query = query.ilike('body_text', `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      if (diff) query = query.eq('difficulty', diff);
      if (cat) query = query.eq('category_id', cat);
      if (tag) query = query.eq('tag_filter.tag_id', tag);
      const res = await query;
      if (stale) return;
      if (res.error) { setError(res.error.message); setLoading(false); return; }
      const list = res.data as unknown as Row[];
      const used = list.length ? await supabase.from('question_usage').select('question_id, status').in('question_id', list.map((r) => r.id)) : { data: [] };
      if (stale) return;
      const map: Record<string, Usage> = {};
      for (const u of (used.data ?? []) as { question_id: string; status: string }[]) {
        const m = (map[u.question_id] ??= { released: 0, draft: 0 });
        if (u.status === 'draft') m.draft++; else m.released++;
      }
      setRows(list); setTotal(res.count ?? 0); setUsage(map); setLoading(false);
    })();
    return () => { stale = true; };
  }, [term, diff, cat, tag, page]);

  const pages = Math.max(1, Math.ceil(total / PAGE));
  const filter = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };

  return (
    <aside aria-label="Question bank picker" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold">Question bank</h2>
        {onClose && <button type="button" onClick={onClose} aria-label="Close panel" className="size-9 rounded-lg border border-line-strong lg:hidden">✕</button>}
      </div>
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search questions" aria-label="Search question bank"
             className="h-10 rounded-[10px] border border-line-strong px-3 text-sm" />
      <div role="group" aria-label="Difficulty" className="flex rounded-lg bg-[#ecebf3] p-1 text-sm font-semibold">
        {DIFFS.map(([v, l]) => (
          <button key={v} type="button" aria-pressed={diff === v} onClick={() => filter(setDiff)(v)}
                  className={`flex-1 rounded-md px-2 py-1.5 ${diff === v ? 'bg-white text-ink shadow-sm' : 'text-[#5b5977]'}`}>{l}</button>
        ))}
      </div>
      <select value={cat} onChange={(e) => filter(setCat)(e.target.value)} aria-label="Category filter" className="h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm">
        <option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      {tags.length > 0 && (
        <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto" role="group" aria-label="Tag filter">
          {tags.map((t) => (
            <button key={t.id} type="button" aria-pressed={tag === t.id} onClick={() => filter(setTag)(tag === t.id ? '' : t.id)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${tag === t.id ? 'border-night bg-night text-white' : 'border-[#c9c7d9] bg-white'}`}>{t.name}</button>
          ))}
        </div>
      )}
      <div className="flex justify-between text-xs text-muted">
        <span aria-live="polite">{loading ? 'Loading…' : `Showing ${rows.length} of ${total}`}</span>
        {!disabled && <span className="hidden lg:inline">Drag a card into the quiz</span>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-[#fde2e4] p-2.5 text-sm text-danger">{error}</p>}
      {!loading && rows.length === 0 && !error && <p className="rounded-lg border border-dashed border-[#9c9ab8] p-4 text-center text-sm text-muted">No saved questions match.</p>}
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => {
          const added = addedIds.has(r.id);
          return (
            <li key={r.id} draggable={!added && !disabled} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', r.id); onDragCard(r.id); }} onDragEnd={() => onDragCard(null)}
                className={`flex items-start gap-2.5 rounded-xl border border-line p-3 ${added ? 'bg-cream' : 'bg-white'} ${!added && !disabled ? 'cursor-grab' : ''}`}>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <p className="whitespace-pre-wrap break-words text-sm font-medium leading-snug">{r.body_text || '(Picture question)'}</p>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className={`rounded-full px-2 py-0.5 capitalize ${DIFF_STYLE[r.difficulty]}`}>{r.difficulty}</span>
                  {r.category && <span className="rounded-full bg-[#e0e7ff] px-2 py-0.5 text-brand-dark">{r.category.name}</span>}
                  <span className="rounded-full bg-[#ecebf3] px-2 py-0.5">{r.type === 'mcq' ? 'MCQ' : 'One word'}</span>
                </div>
                <span className="text-[11px] text-muted">{usageText(usage[r.id])}</span>
              </div>
              <button type="button" disabled={added || disabled} onClick={() => onAdd(r.id)} aria-label={added ? 'Already in the quiz' : `Add to quiz: ${r.body_text.slice(0, 60)}`}
                      className={`h-9 flex-none rounded-lg border px-3 text-sm font-semibold ${added ? 'border-transparent bg-[#ecebf3] text-[#3b3a55]' : 'border-brand bg-white text-night-2 hover:bg-[#eef0ff]'} disabled:cursor-not-allowed`}>
                {added ? 'Added' : '+ Add'}
              </button>
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm font-semibold">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-line-strong px-3 py-1.5 disabled:opacity-40">← Prev</button>
          <span className="text-muted">{page} / {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-line-strong px-3 py-1.5 disabled:opacity-40">Next →</button>
        </div>
      )}
    </aside>
  );
}
