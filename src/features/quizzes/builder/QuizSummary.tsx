'use client';

import { useState } from 'react';
import { DIFFICULTIES } from '@/lib/difficulty';
import type { BuilderQuestion } from './model';

/** How many questions per difficulty and per category. Only levels and categories that have questions are listed. */
export function summarize(questions: Pick<BuilderQuestion, 'difficulty' | 'category'>[]) {
  const levels = DIFFICULTIES.map((d) => ({ ...d, count: questions.filter((q) => q.difficulty === d.value).length })).filter((d) => d.count > 0);
  const tally = new Map<string, number>();
  for (const q of questions) {
    const name = q.category ?? 'No category';
    tally.set(name, (tally.get(name) ?? 0) + 1);
  }
  // Most questions first; same count, alphabetical.
  const categories = [...tally].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { levels, categories };
}

/** Counts bar for the builder and the preview. On a phone it is one line that opens; on a desktop it is always open. */
export function QuizSummary({ questions, stickyOnDesktop = false }: { questions: BuilderQuestion[]; stickyOnDesktop?: boolean }) {
  const [open, setOpen] = useState(false);
  const { levels, categories } = summarize(questions);
  const n = questions.length;
  if (n === 0) return null;
  const body = open ? 'flex' : 'hidden lg:flex';
  return (
    <section aria-label="Question counts"
             className={`rounded-2xl border border-line bg-white p-4 ${stickyOnDesktop ? 'lg:sticky lg:top-3 lg:z-20 lg:shadow-sm' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{n} question{n === 1 ? '' : 's'} in this quiz</p>
          <p className="text-xs text-muted lg:hidden">{levels.length} difficulty level{levels.length === 1 ? '' : 's'} · {categories.length} categor{categories.length === 1 ? 'y' : 'ies'}</p>
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="rounded-lg px-2 text-sm font-semibold text-brand lg:hidden">{open ? 'Hide ▴' : 'Details ▾'}</button>
      </div>
      <div className={`${body} mt-3 flex-col gap-2`}>
        <Group label="Difficulty">
          {levels.map((d) => <span key={d.value} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${d.chip}`}><b className="text-[13px]">{d.count}</b> {d.label}</span>)}
        </Group>
        <Group label="Category">
          {categories.map((c) => <span key={c.name} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#eef0ff] px-3 py-1 text-xs font-semibold text-[#3730a3]"><b className="text-[13px]">{c.count}</b> <span className="break-words">{c.name}</span></span>)}
        </Group>
      </div>
    </section>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-full text-[11px] font-semibold uppercase tracking-wide text-muted sm:w-[78px]">{label}</span>
      {children}
    </div>
  );
}
