'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { SITE_NAME } from '@/lib/env';
import { formatClock, initials } from '@/lib/format';
import type { AttemptInfo, Paper } from '@/features/quizzes/types';
import { LeaveDialog, SubmitDialog, TimeUpDialog } from './Dialogs';
import { Legend, LockIcon, QuestionGrid, SegmentBar } from './QuestionNav';
import { QuestionPanel } from './QuestionPanel';
import { loadGuestResult } from './storage';
import { usePlayer } from './usePlayer';
import { LogoMark } from '@/components/brand/Logo';

function NavButton({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest}
            className="h-12 min-w-12 whitespace-nowrap rounded-[10px] border border-line-strong bg-white px-3.5 text-sm font-semibold disabled:opacity-40 sm:px-5">{children}</button>
  );
}

export function Player({ paper, attempt, viewerName }: { paper: Paper; attempt: AttemptInfo | null; viewerName: string | null }) {
  const p = usePlayer(paper, attempt);
  const router = useRouter();
  // A guest gets one attempt per quiz in this browser: if one is already kept here, show it instead.
  useEffect(() => {
    if (!attempt && loadGuestResult(paper.quiz.id)) router.replace(`/results/guest?quiz=${paper.quiz.id}`);
  }, [attempt, paper.quiz.id, router]);
  const [leaveTo, setLeaveTo] = useState<string | null>(null); // asks first, so nobody leaves a running quiz by accident
  const [confirm, setConfirm] = useState(false);
  const [sheet, setSheet] = useState(false);
  const { q, index, qs } = p;
  const state = p.stateOf(q.id);
  const over = p.phase !== 'playing' || p.remaining === 0;
  const low = p.remaining !== null && p.remaining < 60_000;

  // After locking, move on to the next question (not from the last one). A short pause lets the "locked" state be seen first.
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (advance.current) clearTimeout(advance.current); }, []);
  const lockAndAdvance = () => {
    p.lock();
    const from = index;
    if (from >= qs.length - 1) return;
    if (advance.current) clearTimeout(advance.current);
    advance.current = setTimeout(() => p.setIndex((cur) => (cur === from ? from + 1 : cur)), 520);
  };

  const go = (i: number) => { p.setIndex(Math.min(Math.max(i, 0), qs.length - 1)); setSheet(false); setConfirm(false); };

  const lockLabel = state === 'locked' ? 'Locked' : 'Lock answer';
  const note = state === 'locked' ? 'Locked. This answer is final and will be scored.'
    : state === 'selected' ? 'Not locked yet, so it won\u2019t be scored. Tap the option again to clear it.'
    : 'Pick an option, then lock it to count it. Tap a selected option again to clear it.';

  // On very narrow phones only the arrows show, so the Lock button keeps its room; screen readers still hear the full words.
  const prevBtn = <NavButton onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous question">← <span className="hidden min-[380px]:inline">Previous</span></NavButton>;
  const nextBtn = <NavButton onClick={() => go(index + 1)} disabled={index === qs.length - 1} aria-label="Next question"><span className="hidden min-[380px]:inline">Next</span> →</NavButton>;
  const lockBtn = (extra: string) => (
    <button type="button" onClick={lockAndAdvance} disabled={over || state !== 'selected'}
            className={`flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-locked px-4 sm:px-6 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 ${extra}`}>
      <LockIcon size={16} />{lockLabel}
    </button>
  );

  // Links to other pages ask first while the quiz is running.
  const leaveGuard = (href: string) => (e: React.MouseEvent) => {
    if (p.phase !== 'playing') return;
    e.preventDefault();
    setLeaveTo(href);
  };

  const share = p.remaining === null ? 1 : Math.max(0, Math.min(1, p.remaining / (paper.quiz.duration_minutes * 60_000)));
  const timer = (
    <div role="timer" aria-label="Time left" className="relative h-[58px] w-[58px] flex-none font-display text-[14px] font-bold tabular-nums text-white">
      <svg width="58" height="58" viewBox="0 0 52 52" fill="none" strokeWidth="4" strokeLinecap="round" aria-hidden>
        <circle cx="26" cy="26" r="26" className={`transition-colors ${low ? 'fill-[#b91c1c]' : 'fill-night-2'}`} stroke="none" />
        <circle cx="26" cy="26" r="21" stroke="rgba(255,255,255,.25)" />
        <circle cx="26" cy="26" r="21" stroke="#fff" strokeDasharray={2 * Math.PI * 21} strokeDashoffset={2 * Math.PI * 21 * (1 - share)} transform="rotate(-90 26 26)" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">{p.remaining === null ? '--:--' : formatClock(p.remaining)}</span>
    </div>
  );
  // Tells screen-reader users once when a minute is left (the timer itself does not speak every second).
  const warning = <p role="status" className="sr-only">{low && p.phase === 'playing' ? 'Less than one minute left.' : ''}</p>;
  const submitBtn = (
    <button type="button" onClick={() => setConfirm(true)} disabled={over}
            className="h-10 rounded-[10px] bg-gold px-5 text-sm font-bold text-ink disabled:opacity-60">Submit</button>
  );

  // Laptop (as designed): the note and Lock button sit at the bottom of the question card, Previous and Next sit under it.
  const cardFooter = (
    <div className="hidden flex-wrap items-center justify-between gap-3 lg:flex">
      <span className="min-w-[240px] flex-1 text-[13px] leading-normal text-muted">{note}</span>
      {lockBtn('')}
    </div>
  );
  // Phone: one bottom bar with all three buttons.
  const phoneBar = <div className="flex items-center gap-2.5">{prevBtn}{lockBtn('flex-1')}{nextBtn}</div>;

  return (
    <div className="calm-page flex min-h-dvh flex-col bg-cream">
      {warning}
      <div className="sticky top-0 z-30">
        <header className="bg-night text-white">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-x-3.5">
              <Link href="/" onClick={leaveGuard('/')} className="flex flex-none items-center gap-2.5" title="Go to the home page">
                <LogoMark />
                <span className="hidden font-display text-lg font-semibold sm:inline">{SITE_NAME}</span>
              </Link>
              <h1 className="min-w-0 truncate font-display text-base font-medium text-[#c7c4f0]" title={paper.quiz.title}>{paper.quiz.title}</h1>
            </div>
            {viewerName ? (
              <Link href="/account" onClick={leaveGuard('/account')} className="flex flex-none items-center gap-2.5 text-sm font-medium" title="Your account">
                <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-gold text-[13px] font-bold text-ink">{initials(viewerName)}</span>
                <span className="hidden sm:inline">{viewerName}</span>
              </Link>
            ) : <span className="flex-none text-sm font-medium text-[#c7c4f0]">Guest</span>}
          </div>
        </header>
        <div className="bg-cream">
          <div className="mx-auto flex max-w-[1280px] items-center justify-end px-4 py-2 sm:px-6">
            {/* on wide screens this row is as wide as the question panel below it, so the timer lines up with the panel's left edge */}
            <div className="flex items-center justify-end gap-3 lg:w-[280px] lg:justify-between">{timer}{submitBtn}</div>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[1280px] flex-1 gap-6 px-4 pb-5 pt-2 sm:px-6">

        <main id="main" className="flex min-w-0 flex-1 flex-col gap-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-8">
          <button type="button" onClick={() => setSheet(true)} className="flex flex-col gap-2 rounded-xl border border-line bg-white px-4 py-3 text-left lg:hidden" aria-label="Open question list">
            <span className="flex justify-between text-sm font-semibold"><span>Question {index + 1} of {qs.length} · {p.counts.left} left</span><span className="text-brand">List</span></span>
            <SegmentBar qs={qs} index={index} stateOf={p.stateOf} />
          </button>

          {p.message && p.phase === 'playing' && (
            <p role="alert" className="rounded-xl border border-note-line bg-note p-3.5 text-sm leading-relaxed">{p.message}</p>
          )}

          <QuestionPanel key={q.id} q={q} number={index + 1} total={qs.length} state={state} pick={p.picks[q.id] ?? ''}
                         lockedAnswer={p.locked[q.id]} onPick={(v) => p.setPick(q.id, v)} disabled={over} footer={cardFooter} />

          <div className="hidden justify-between lg:flex">{prevBtn}{nextBtn}</div>
          {p.guest && <p className="text-[13px] text-muted">You are a guest. Your result won&apos;t be saved.</p>}
        </main>

        <aside className="hidden w-[280px] flex-none flex-col gap-3 self-start lg:sticky lg:top-[132px] lg:flex" aria-label="Question list">
          <div className="calm-panel flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
            <div className="flex items-baseline justify-between"><h2 className="font-display text-base font-semibold">Questions</h2><span className="text-sm font-semibold text-night-2">{p.counts.left} left</span></div>
            <QuestionGrid qs={qs} index={index} stateOf={p.stateOf} onPick={go} />
            <Legend />
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(30,27,75,0.06)] lg:hidden">{phoneBar}</div>

      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end bg-ink/50 lg:hidden" onClick={() => setSheet(false)}>
          <div role="dialog" aria-modal="true" aria-label="Question list" onClick={(e) => e.stopPropagation()}
               className="flex max-h-[80dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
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
      {leaveTo && p.phase === 'playing' && (
        <LeaveDialog guest={p.guest} onStay={() => setLeaveTo(null)} onLeave={() => router.push(leaveTo)} />
      )}
      {p.phase === 'submitting' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 text-white" role="status">Submitting…</div>
      )}
      {p.phase === 'timeup' && <TimeUpDialog message={p.message} />}
    </div>
  );
}
