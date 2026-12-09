'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export type Tag = { id: string; name: string };

export function TagPicker({ all, selected, onChange, onCreated }: {
  all: Tag[]; selected: string[]; onChange: (ids: string[]) => void; onCreated: (t: Tag) => void;
}) {
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const term = q.trim();
  const exact = all.find((t) => t.name.toLowerCase() === term.toLowerCase());
  const matches = all.filter((t) => !selected.includes(t.id) && t.name.toLowerCase().includes(term.toLowerCase())).slice(0, 8);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  async function create() {
    setError('');
    if (!term || term.length > 40) { setError('A tag needs 1 to 40 characters.'); return; }
    const supabase = createClient();
    const { data, error: err } = await supabase.from('tags').insert({ name: term }).select('id, name').single();
    if (err) { setError(err.code === '23505' ? 'That tag already exists. Pick it from the list.' : err.message); return; }
    onCreated(data); onChange([...selected, data.id]); setQ('');
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5" aria-live="polite">
        {selected.length === 0 && <span className="text-sm text-muted">No tags yet.</span>}
        {selected.map((id) => {
          const t = all.find((x) => x.id === id);
          return t && (
            <button type="button" key={id} onClick={() => toggle(id)} aria-label={`Remove tag ${t.name}`}
                    className="inline-flex items-center gap-1 rounded-full bg-[#e0e7ff] px-2.5 py-1 text-sm font-medium text-brand-dark">
              <span className="break-words">{t.name}</span><span aria-hidden>×</span>
            </button>
          );
        })}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or add a tag" aria-label="Search or add a tag"
             onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (exact && !selected.includes(exact.id)) { toggle(exact.id); setQ(''); } else if (!exact) void create(); } }}
             className="h-10 rounded-[10px] border border-line-strong bg-white px-3 text-sm" />
      <div className="flex flex-wrap gap-1.5">
        {matches.map((t) => (
          <button type="button" key={t.id} onClick={() => { toggle(t.id); setQ(''); }}
                  className="rounded-full border border-line-strong bg-white px-2.5 py-1 text-sm hover:bg-cream">+ {t.name}</button>
        ))}
        {term && !exact && (
          <button type="button" onClick={create} className="rounded-full border border-dashed border-brand px-2.5 py-1 text-sm font-semibold text-brand">
            Create tag &ldquo;{term}&rdquo;
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
