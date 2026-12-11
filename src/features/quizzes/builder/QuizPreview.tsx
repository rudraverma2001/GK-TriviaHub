'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SortableList } from '@/components/ui/SortableList';
import { createClient } from '@/lib/supabase/client';
import { formatMarks } from '@/lib/format';
import { DIFF } from './QuestionRow';
import { QuestionBody } from './QuestionBody';
import { moveItem, totalMarks, type BuilderQuestion, type QuizStatus } from './model';

/** Every question of a quiz on one page. Drafts can be reordered here; the new order is stored only when "Save order" is pressed. */
export function QuizPreview({ quizId, title, status, minutes, questions }: {
  quizId: string; title: string; status: QuizStatus; minutes: number; questions: BuilderQuestion[];
}) {
  const router = useRouter();
  const [list, setList] = useState(questions);
  const [show, setShow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const locked = status !== 'draft';
  const changed = list.some((q, i) => q.id !== questions[i]?.id);

  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  async function saveOrder() {
    setBusy(true); setMsg(null);
    const { error } = await createClient().rpc('reorder_quiz_questions', { p_quiz_id: quizId, p_order: list.map((q) => q.id) });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    setMsg({ ok: true, text: 'Order saved.' });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/admin/quizzes/${quizId}`} className="text-sm font-semibold text-brand hover:underline">← Back to the quiz</Link>
          <h1 className="mt-1 break-words font-display text-3xl font-bold sm:text-[32px]">{title || 'Untitled quiz'}</h1>
          <p className="text-sm text-muted">
            Preview · {list.length} question{list.length === 1 ? '' : 's'} · {formatMarks(totalMarks(list))} marks · {minutes} min
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-line-strong bg-white px-4 py-2.5 text-sm font-semibold">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[#4338ca]" />
            Show correct answers
          </label>
          {!locked && (
            <>
              {changed && <button type="button" disabled={busy} onClick={() => { setList(questions); setMsg(null); }} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Undo changes</button>}
              <button type="button" disabled={!changed || busy} onClick={saveOrder}
                      className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50">{busy ? 'Saving…' : 'Save order'}</button>
            </>
          )}
        </div>
      </div>

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? 'bg-[#dcfce7] text-good' : 'bg-[#fde2e4] text-danger'}`}>{msg.text}</p>}
      {changed && <p className="rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3 text-sm">The new order is not saved yet. Press <strong>Save order</strong> to keep it.</p>}
      {!locked && list.length > 1 && <p className="text-sm text-muted">Drag the ⠿ handle to reorder. With a keyboard, focus the handle and press <kbd className="rounded border border-line-strong bg-white px-1.5">Alt</kbd> + <kbd className="rounded border border-line-strong bg-white px-1.5">↑</kbd> or <kbd className="rounded border border-line-strong bg-white px-1.5">↓</kbd>.</p>}
      {locked && <p className="text-sm text-muted">This quiz is {status}, so its order is locked.</p>}

      {list.length === 0 && <div className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">This quiz has no questions yet.</div>}
      <SortableList items={list} getId={(q) => q.id} disabled={locked} onMove={(from, to) => { setList((p) => moveItem(p, from, to)); setMsg(null); }}
                    renderItem={(q, i, handle) => (
                      <article className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 ${handle.dragging ? 'border-brand' : 'border-line'}`}>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                          {handle.node}
                          <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-night font-display text-sm font-bold text-white">{i + 1}</span>
                          <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5 text-xs font-semibold">{q.type === 'mcq' ? 'MCQ' : 'One word'}</span>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${DIFF[q.difficulty]}`}>{q.difficulty}</span>
                          <span className="ml-auto text-sm font-semibold text-muted">+{formatMarks(Number(q.marksCorrect))}{Number(q.marksWrong) > 0 ? ` / −${formatMarks(Number(q.marksWrong))}` : ''}</span>
                        </div>
                        <QuestionBody q={q} showAnswers={show} />
                      </article>
                    )} />
    </div>
  );
}
