'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { formatClock, formatMarks } from '@/lib/format';
import { listGuestResults } from '@/features/player/storage';
import type { QuizCard } from './types';

type Collection = { id: string; name: string };
export type Result = { id: string; quiz_id: string; score: number; max_score: number };
export type Running = { attempt_id: string; quiz_id: string; deadline_at: string };

/** "In progress · 12:40 left". Counts down using the server's clock, so a wrong clock on the device does not matter. */
function TimeLeft({ deadline, serverNow }: { deadline: string; serverNow: string }) {
  const [offset] = useState(() => new Date(serverNow).getTime() - Date.now());
  const left = () => new Date(deadline).getTime() - (Date.now() + offset);
  const [ms, setMs] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setMs(left()), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);
  return ms > 0
    ? <span>In progress · <strong className="tabular-nums">{formatClock(ms)}</strong> left</span>
    : <span>Time is up. Open it to see your result.</span>;
}

export function HomeBrowser({
  quizzes, collections, results, running = [], serverNow = '', guest = false, canReattempt = false,
}: { quizzes: QuizCard[]; collections: Collection[]; results: Result[]; running?: Running[]; serverNow?: string; guest?: boolean; canReattempt?: boolean }) {
  const [tab, setTab] = useState('all');
  const [subject, setSubject] = useState('all');
  const [search, setSearch] = useState('');

  const hasSubjects = quizzes.some((q) => q.category_id);
  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    quizzes.forEach((q) => q.category_id && q.category_name && map.set(q.category_id, q.category_name));
    return [...map].map(([id, name]) => ({ id, name }));
  }, [quizzes]);
  // Guests have no account, so their finished attempts are the ones kept in this browser.
  const [kept, setKept] = useState<Result[]>([]);
  useEffect(() => {
    if (guest) setKept(listGuestResults().map(({ quizId, result }) => ({ id: quizId, quiz_id: quizId, score: result.score, max_score: result.max_score })));
  }, [guest]);
  const last = useMemo(() => new Map((guest ? kept : results).map((r) => [r.quiz_id, r])), [guest, kept, results]);
  const live = useMemo(() => new Map(running.map((a) => [a.quiz_id, a])), [running]);

  const tabs = [
    { id: 'all', name: 'All', count: quizzes.length },
    ...collections.map((c) => ({ id: c.id, name: c.name, count: quizzes.filter((q) => q.collection_id === c.id).length })),
  ];

  const shown = quizzes.filter(
    (q) =>
      (tab === 'all' || q.collection_id === tab) &&
      (subject === 'all' || q.category_id === subject) &&
      q.title.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Available quizzes</h1>
          <p className="text-base text-muted">Choose a collection, then pick a quiz and begin whenever you&apos;re ready.</p>
        </div>
        <label className="flex h-11 w-full min-w-[240px] items-center gap-2.5 rounded-[10px] border border-line-strong bg-white px-3.5 sm:w-auto sm:min-w-[280px]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" aria-label="Search quizzes" placeholder="Search quizzes" value={search}
                 onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] border border-note-line bg-note px-[18px] py-3.5">
        <span className="text-sm font-bold">Quick rules</span>
        <span className="min-w-[260px] flex-1 text-sm leading-relaxed text-muted">
          Correct answers earn marks, wrong answers can lose marks, skipped questions score 0. Only <strong className="text-ink">locked</strong> answers count. The timer submits your quiz automatically at zero.
        </span>
        <Link href="/rules" className="inline-block py-2 text-sm font-semibold underline">Read all rules</Link>
      </div>

      <div role="tablist" aria-label="Collections" className="flex flex-wrap gap-2.5">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={`flex min-h-12 items-center gap-3 rounded-[14px] border-[1.5px] transition-all duration-200 px-4 py-2 text-left ${tab === t.id ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:border-line-strong'}`}>
            <span className="text-[15px] font-bold">{t.name}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tab === t.id ? 'bg-white/20 text-white' : 'bg-[#ecebf3] text-[#3b3a55]'}`}>{t.count}</span>
          </button>
        ))}
      </div>

      {hasSubjects && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] font-semibold text-muted">Subject</span>
          {[{ id: 'all', name: 'All subjects' }, ...subjects].map((s) => (
            <button key={s.id} type="button" onClick={() => setSubject(s.id)}
                    className={`h-10 rounded-full border px-4 text-[13px] font-semibold transition-all duration-200 ${subject === s.id ? 'border-night bg-night text-white' : 'border-line-strong bg-white'}`}>
              {s.name}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-muted">
          {quizzes.length === 0 ? 'No quizzes have been released yet. Check back soon.' : 'No quizzes match. Try another collection or search.'}
        </p>
      ) : (
        <div className="calm-grid grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
          {shown.map((q) => {
            const r = last.get(q.id);
            const a = live.get(q.id);
            return (
              <article key={q.id} className="calm-card flex flex-col gap-4 rounded-[18px] border border-line bg-white p-[22px]">
                <div className="flex flex-wrap gap-1.5">
                  {q.category_name && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-night-2">{q.category_name}</span>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <h2 className="break-words font-display text-xl font-semibold leading-snug">{q.title}</h2>
                  {q.description && <p className="break-words text-sm text-muted">{q.description}</p>}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
                  <span>{q.question_count} questions</span>
                  <span>{q.duration_minutes} min</span>
                  <span>{formatMarks(q.total_marks)} marks</span>
                </div>
                {a && (
                  <div className="rounded-lg bg-[#ede9fe] px-3 py-2 text-[13px] text-[#4c1d95]"><TimeLeft deadline={a.deadline_at} serverNow={serverNow} /></div>
                )}
                {r && (
                  <div className="rounded-lg bg-[#ecebf3] px-3 py-2 text-[13px]">
                    Your last score <strong>{formatMarks(r.score)} / {formatMarks(r.max_score)}</strong>
                  </div>
                )}
                <div className="mt-auto flex flex-col gap-2">
                  {a ? (
                    <Link href={`/quiz/${q.id}/play?resume=${a.attempt_id}`} prefetch={false} className="inline-flex h-11 items-center justify-center rounded-[10px] bg-brand font-semibold text-white hover:bg-brand-dark">
                      Resume
                    </Link>
                  ) : (!r || canReattempt) && (
                    <Link prefetch={false} href={`/quiz/${q.id}`} className="inline-flex h-11 items-center justify-center rounded-[10px] bg-brand font-semibold text-white hover:bg-brand-dark">
                      {r ? 'Reattempt' : 'Start'}
                    </Link>
                  )}
                  {r && (
                    <Link href={guest ? `/results/guest?quiz=${q.id}` : `/results/${r.id}`}
                          className={`inline-flex h-11 items-center justify-center rounded-[10px] font-semibold ${a || canReattempt ? 'border border-line-strong bg-white hover:bg-cream' : 'bg-brand text-white hover:bg-brand-dark'}`}>
                      Review answers
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
