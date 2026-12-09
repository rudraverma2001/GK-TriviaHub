'use client';

import { useState } from 'react';
import { formatClock } from '@/lib/format';
import type { AttemptInfo, Paper } from '@/features/quizzes/types';
import { SubmitDialog, TimeUpDialog } from './Dialogs';
import { Legend, LockIcon, QuestionGrid, SegmentBar } from './QuestionNav';
import { QuestionPanel } from './QuestionPanel';
import { usePlayer } from './usePlayer';

export function Player({ paper, attempt }: { paper: Paper; attempt: AttemptInfo | null }) {
  const p = usePlayer(paper, attempt);
  const [confirm, setConfirm] = useState(false);
  const [sheet, setSheet] = useState(false);
  const { q, index, qs } = p;
  const state = p.stateOf(q.id);
  const over = p.phase !== 'playing' || p.remaining === 0;
  const low = p.remaining !== null && p.remaining < 60_000;

  const go = (i: number) => { p.setIndex(Math.min(Math.max(i, 0), qs.length - 1)); setSheet(false); setConfirm(false); };

  const actions = (
    <div className="flex items-center gap-2.5">
      <button type="button" onClick={() => go(index - 1)} disabled={index === 0}
              className="h-12 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold disabled:opacity-40">Previous</button>
      <button type="button" onClick={p.lock} disabled={over || state !== 'selected'}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-[10px] bg-locked px-6 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 lg:flex-none">
        <LockIcon size={16} />{state === 'locked' ? 'Locked' : 'Lock answer'}
      </button>
      <button type="button" onClick={() => go(index + 1)} disabled={index === qs.length - 1}
              className="h-12 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold disabled:opacity-40">Next</button>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="sticky top-0 z-30 bg-night text-white">
        <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-3 sm:px-6">
          <h1 className="min-w-0 flex-1 truncate font-display text-base font-semibold sm:text-lg" title={paper.quiz.title}>{paper.quiz.title}</h1>
          <div role="timer" aria-label="Time left" className={`rounded-full px-3.5 py-1.5 font-display text-base font-bold tabular-nums ${low ? 'bg-[#b91c1c]' : 'bg-night-2'}`}>
            {p.remaining === null ? '--:--' : formatClock(p.remaining)}
          </div>
          <button type="button" onClick={() => setConfirm(true)} disabled={over}
                  className="h-10 rounded-[10px] bg-gold px-5 text-sm font-bold text-ink disabled:opacity-60">Submit</button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1280px] flex-1 gap-6 px-4 py-5 sm:px-6">

        <main className="flex min-w-0 flex-1 flex-col gap-4 pb-28 lg:pb-8">
          <button type="button" onClick={() => setSheet(true)} className="flex flex-col gap-2 rounded-xl border border-line bg-white px-4 py-3 text-left lg:hidden" aria-label="Open question list">
            <span className="flex justify-between text-sm font-semibold"><span>Question {index + 1} of {qs.length} · {p.counts.left} left</span><span className="text-brand">List</span></span>
            <SegmentBar qs={qs} index={index} stateOf={p.stateOf} />
          </button>

          {p.message && p.phase === 'playing' && (
            <p role="alert" className="rounded-xl border border-note-line bg-note p-3.5 text-sm leading-relaxed">{p.message}</p>
          )}

          <QuestionPanel key={q.id} q={q} number={index + 1} total={qs.length} state={state} pick={p.picks[q.id] ?? ''}
                         lockedAnswer={p.locked[q.id]} onPick={(v) => p.setPick(q.id, v)} disabled={over} />

          <div className="hidden lg:block">{actions}</div>
          {p.guest && <p className="text-[13px] text-muted">You are a guest. Your result won&apos;t be saved.</p>}
        </main>

        <aside className="hidden w-[280px] flex-none flex-col gap-4 self-start rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-[84px] lg:flex" aria-label="Question list">
          <div className="flex items-baseline justify-between"><h2 className="font-display text-base font-semibold">Questions</h2><span className="text-sm font-semibold text-night-2">{p.counts.left} left</span></div>
          <QuestionGrid qs={qs} index={index} stateOf={p.stateOf} onPick={go} />
          <Legend />
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 py-3 lg:hidden">{actions}</div>

      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end bg-ink/50 lg:hidden" onClick={() => setSheet(false)}>
          <div role="dialog" aria-modal="true" aria-label="Question list" onClick={(e) => e.stopPropagation()}
               className="flex max-h-[80vh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-5">
            <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" />
            <div className="flex items-baseline justify-between"><h2 className="font-display text-lg font-semibold">Questions</h2><span className="text-sm font-semibold text-night-2">{p.counts.left} left</span></div>
            <QuestionGrid qs={qs} index={index} stateOf={p.stateOf} onPick={go} />
            <Legend />
          </div>
        </div>
      )}

      {confirm && p.phase === 'playing' && (
        <SubmitDialog counts={p.counts} busy={false} onCancel={() => setConfirm(false)} onGo={go}
                      onSubmit={() => { setConfirm(false); void p.finish(false); }} />
      )}
      {p.phase === 'submitting' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 text-white" role="status">Submitting…</div>
      )}
      {p.phase === 'timeup' && <TimeUpDialog message={p.message} />}
    </div>
  );
}
