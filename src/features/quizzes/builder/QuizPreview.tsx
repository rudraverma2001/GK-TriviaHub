'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SortableList } from '@/components/ui/SortableList';
import { createClient } from '@/lib/supabase/client';
import { formatMarks } from '@/lib/format';
import { difficultyChip, difficultyLabel } from '@/lib/difficulty';
import { QuestionBody } from './QuestionBody';
import { QuizSummary } from './QuizSummary';
import { moveItem, totalMarks, type BuilderQuestion, type QuizStatus } from './model';

/** The correct answer as one short piece of text for the compact row. */
function answerText(q: BuilderQuestion): string {
  if (q.type === 'mcq') return q.correctOption === null ? '' : q.options[q.correctOption] ?? '';
  return q.accepted[0] ?? '';
}

/** Every question of a quiz as one line, to see and reorder many at once. A line opens to show the whole question. */
export function QuizPreview({ quizId, title, status, minutes, questions, live = false }: {
  quizId: string; title: string; status: QuizStatus; minutes: number; questions: BuilderQuestion[]; live?: boolean;
}) {
  const router = useRouter();
  const [list, setList] = useState(questions);
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const locked = status !== 'draft';
  const backHref = live ? `/admin/live/sets/${quizId}` : `/admin/quizzes/${quizId}`;
  const changed = list.some((q, i) => q.id !== questions[i]?.id);
  const allOpen = list.length > 0 && open.size === list.length;

  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  const toggle = (id: string) => setOpen((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  async function saveOrder() {
    setBusy(true); setMsg(null);
    const { error } = await createClient().rpc('reorder_quiz_questions', { p_quiz_id: quizId, p_order: list.map((q) => q.id) });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    setMsg({ ok: true, text: 'Order saved.' });
    router.refresh();
  }

  const chip = 'flex-none rounded-full px-2.5 py-0.5 text-xs font-semibold';
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href={backHref} className="text-sm font-semibold text-brand hover:underline">{live ? '← Back to the set' : '← Back to the quiz'}</Link>
          <h1 className="mt-1 break-words font-display text-3xl font-bold sm:text-[32px]">{title || (live ? 'Untitled set' : 'Untitled quiz')}</h1>
          <p className="text-sm text-muted">
            Preview · {list.length} question{list.length === 1 ? '' : 's'}{live ? ' · question 1–2 stage 1, 3–7 stage 2, 8–12 stage 3' : ` · ${formatMarks(totalMarks(list))} marks · ${minutes} min`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-line-strong bg-white px-4 py-2.5 text-sm font-semibold">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[#4338ca]" />
            Show correct answers
          </label>
          <button type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(list.map((q) => q.id)))}
                  className="h-11 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold">{allOpen ? 'Collapse all' : 'Expand all'}</button>
          {!locked && (
            <>
              {changed && <button type="button" disabled={busy} onClick={() => { setList(questions); setMsg(null); }} className="h-11 rounded-[10px] px-3 text-sm font-semibold text-[#3b3a55]">Undo changes</button>}
              <button type="button" disabled={!changed || busy} onClick={saveOrder}
                      className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? 'Saving…' : 'Save order'}</button>
            </>
          )}
        </div>
      </div>

      <QuizSummary questions={list} noun={live ? 'set' : 'quiz'} />

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? 'bg-[#dcfce7] text-good' : 'bg-[#fde2e4] text-danger'}`}>{msg.text}</p>}
      {changed && <p className="rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3 text-sm">The new order is not saved yet. Press <strong>Save order</strong> to keep it.</p>}
      {!locked && list.length > 1 && <p className="text-sm text-muted">Drag the ⠿ handle to reorder. With a keyboard, focus the handle and press <kbd className="rounded border border-line-strong bg-white px-1.5">Alt</kbd> + <kbd className="rounded border border-line-strong bg-white px-1.5">↑</kbd> or <kbd className="rounded border border-line-strong bg-white px-1.5">↓</kbd>.</p>}
      {locked && <p className="text-sm text-muted">This {live ? 'set' : 'quiz'} is {status}, so its order is locked.</p>}

      {list.length === 0 && <div className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">This {live ? 'set' : 'quiz'} has no questions yet.</div>}
      <SortableList items={list} getId={(q) => q.id} disabled={locked} className="flex flex-col gap-1.5"
                    onMove={(from, to) => { setList((p) => moveItem(p, from, to)); setMsg(null); }}
                    renderItem={(q, i, handle) => {
                      const isOpen = open.has(q.id);
                      const ans = show ? answerText(q) : '';
                      return (
                        <article className={`rounded-xl border bg-white ${handle.dragging || isOpen ? 'border-brand' : 'border-line'}`}>
                          <div className="flex items-center gap-2.5 px-3 py-2">
                            {handle.node}
                            <span aria-hidden className="flex size-7 flex-none items-center justify-center rounded-full bg-night font-display text-xs font-bold text-white">{i + 1}</span>
                            <p className="min-w-0 flex-1 truncate text-sm font-medium" title={q.bodyText}>{q.bodyText}</p>
                            {ans && <span title={ans} className="hidden max-w-[180px] flex-none truncate rounded-md border border-good bg-[#f0fdf4] px-2 py-0.5 text-xs font-semibold text-good md:inline">{ans}</span>}
                            <span className={`${chip} hidden sm:inline ${difficultyChip(q.difficulty)}`}>{difficultyLabel(q.difficulty)}</span>
                            <span className={`${chip} hidden bg-[#ecebf3] lg:inline`}>{q.type === 'mcq' ? 'MCQ' : 'One word'}</span>
                            {live
                              ? <span className="flex-none text-xs font-semibold text-muted">Stage {i < 2 ? 1 : i < 7 ? 2 : 3}</span>
                              : <span className="flex-none text-xs font-semibold text-muted">+{formatMarks(Number(q.marksCorrect))}{Number(q.marksWrong) > 0 ? ` / −${formatMarks(Number(q.marksWrong))}` : ''}</span>}
                            <button type="button" aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} details of question ${i + 1}`} onClick={() => toggle(q.id)}
                                    className="flex size-8 flex-none items-center justify-center rounded-lg text-muted hover:bg-cream">{isOpen ? '▴' : '▾'}</button>
                          </div>
                          {isOpen && (
                            <div className="flex flex-col gap-3 border-t border-line px-4 py-3">
                              <QuestionBody q={q} showAnswers={show} />
                            </div>
                          )}
                        </article>
                      );
                    }} />
    </div>
  );
}
