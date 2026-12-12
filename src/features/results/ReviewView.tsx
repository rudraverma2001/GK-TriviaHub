'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RichContent, hasRichText, questionImageUrl } from '@/components/rich/RichContent';
import { formatDate, formatMarks } from '@/lib/format';
import type { Review, ReviewQuestion } from '@/features/quizzes/types';
import { ChallengeDialog } from '@/features/challenges/ChallengeDialog';
import { createClient } from '@/lib/supabase/client';
import { SignInLink } from '@/components/layout/SignInLink';
import { GuestChallengeButton } from './GuestChallengeButton';

const LETTERS = ['A', 'B', 'C', 'D'];

function Tag({ children, tone }: { children: React.ReactNode; tone: 'good' | 'bad' | 'grey' | 'note' }) {
  const t = { good: 'bg-[#dcfce7] text-good', bad: 'bg-[#ffe4e6] text-danger', grey: 'bg-[#ecebf3] text-[#3b3a55]', note: 'bg-[#fef3c7] text-[#92400e]' }[tone];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t}`}>{children}</span>;
}

function Thumbs({ questionId, initial }: { questionId: string; initial: number | null }) {
  const [vote, setVote] = useState<number | null>(initial);
  const [error, setError] = useState('');
  async function set(v: 1 | -1) {
    const next = vote === v ? 0 : v; // tap again to remove
    const { error } = await createClient().rpc('set_vote', { p_question_id: questionId, p_vote: next });
    if (error) setError(error.message);
    else { setError(''); setVote(next === 0 ? null : next); }
  }
  const btn = (v: 1 | -1, label: string, icon: string) => (
    <button type="button" aria-pressed={vote === v} aria-label={label} onClick={() => set(v)}
            className={`h-9 cursor-pointer rounded-lg border px-3 text-sm ${vote === v ? 'border-brand bg-brand-soft font-semibold' : 'border-line-strong bg-white'}`}>{icon}</button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[13px] text-muted">Was this question good?</span>
      {btn(1, 'Thumbs up', '👍')}{btn(-1, 'Thumbs down', '👎')}
      {error && <span role="alert" className="text-[13px] text-danger">{error}</span>}
    </div>
  );
}

function ChallengeButton({ q, quizId, quizTitle, userId }: { q: ReviewQuestion; quizId: string; quizTitle: string; userId: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(q.my_challenge_open ?? false);
  return (
    <>
      {sent
        ? <span className="inline-flex h-9 items-center rounded-lg bg-[#fef3c7] px-3 text-sm font-semibold text-[#92400e]">Challenge sent · waiting for a decision</span>
        : <button type="button" onClick={() => setOpen(true)} className="h-9 rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold hover:bg-cream">Challenge this answer</button>}
      {open && <ChallengeDialog question={q} quizId={quizId} quizTitle={quizTitle} userId={userId} onClose={() => setOpen(false)} onSent={() => { setOpen(false); setSent(true); }} />}
    </>
  );
}

function QuestionReview({ q, userId, quizId, quizTitle }: { q: ReviewQuestion; userId: string | null; quizId: string; quizTitle: string }) {
  const image = questionImageUrl(q.image_path);
  const status = !q.is_answered
    ? <Tag tone="grey">Not answered</Tag>
    : q.is_correct ? <Tag tone="good">Correct</Tag> : <Tag tone="bad">Incorrect</Tag>;
  const yours = q.your_answer;

  return (
    <article className="calm-panel flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-display font-bold">Question {q.position}</span>
        {status}
        {q.answer_corrected && q.answer_updated_at && <Tag tone="note">Answer corrected on {formatDate(q.answer_updated_at)}</Tag>}
        <span className="ml-auto text-sm font-semibold text-muted">
          {Number(q.earned) > 0 ? '+' : Number(q.earned) < 0 ? '−' : ''}{formatMarks(Math.abs(Number(q.earned)))} marks
        </span>
      </div>

      <RichContent doc={q.body} className="text-[17px] font-semibold leading-snug" />
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="max-h-72 max-w-full self-start rounded-xl border border-line object-contain" />
      )}

      {q.type === 'mcq' && q.options ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {q.options.map((text, i) => {
            const right = q.correct_option === i;
            const mine = yours === String(i);
            const cls = right ? 'border-good bg-[#dcfce7]' : mine ? 'border-danger bg-[#ffe4e6]' : 'border-line bg-white';
            return (
              <div key={i} className={`flex items-stretch overflow-hidden rounded-xl border-2 text-[15px] ${cls}`}>
                <span className="flex w-9 flex-none items-center justify-center bg-black/5 font-bold">{LETTERS[i]}</span>
                <span className="min-w-0 flex-1 break-words px-3 py-2.5">{text}</span>
                <span className="flex flex-col items-end justify-center gap-0.5 px-2.5 text-[11px] font-bold">
                  {right && <span className="text-good">Correct answer</span>}
                  {mine && <span className={right ? 'text-good' : 'text-danger'}>Your answer</span>}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 text-[15px]">
          {q.is_answered && <p>Your answer: <strong className={q.is_correct ? 'text-good' : 'text-danger'}>{yours}</strong></p>}
          <p>Correct answer: <strong className="text-good">{q.correct_text}</strong></p>
        </div>
      )}

      {hasRichText(q.explanation) ? (
        <div className="rounded-xl bg-brand-soft p-4">
          <h3 className="mb-1.5 text-sm font-bold text-night-2">Explanation</h3>
          <RichContent doc={q.explanation} className="text-[15px] leading-relaxed" />
        </div>
      ) : null}

      {q.is_time_sensitive && q.time_sensitive_note && (
        <div className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          <span className="font-semibold">This answer may change. </span>
          {/* plain text with links turned into safe anchors */}
          {q.time_sensitive_note.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
            /^https?:\/\//.test(part)
              ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-brand underline">{part}</a>
              : <span key={i}>{part}</span>)}
        </div>
      )}

      {userId ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Thumbs questionId={q.id} initial={q.my_vote ?? null} />
          <ChallengeButton q={q} quizId={quizId} quizTitle={quizTitle} userId={userId} />
        </div>
      ) : (
        <div className="flex justify-end"><GuestChallengeButton quizId={quizId} /></div>
      )}
    </article>
  );
}

export function ReviewView({ review, userId, quizId, canReattempt = false }: { review: Review; userId: string | null; quizId: string; canReattempt?: boolean }) {
  const guest = userId === null;
  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="break-words font-display text-3xl font-bold">{review.quiz.title}</h1>
        {review.submitted_at && <p className="text-sm text-muted">Submitted on {formatDate(review.submitted_at)}</p>}
      </div>

      {guest && (
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          This result is kept only in this browser.{' '}
          <SignInLink href={`/sign-in?next=${encodeURIComponent(`/results/guest?quiz=${quizId}`)}`} className="font-semibold text-brand underline">Sign in</SignInLink>{' '}
          from here to add it to your account. Finish signing in within 3 hours, or it will not be added. You also need an account to send challenges and feedback.</p>
      )}

      <div className="flex flex-wrap items-center gap-6 rounded-2xl bg-gradient-to-br from-night to-night-2 p-6 text-white">
        <div>
          <div className="text-sm text-[#c7c4f0]">Your score</div>
          <div className="font-display text-5xl font-bold">{formatMarks(review.score)} <span className="text-2xl text-[#c7c4f0]">/ {formatMarks(review.max_score)}</span></div>
        </div>
        <dl className="ml-auto grid grid-cols-3 gap-4 text-center">
          <div><dd className="font-display text-2xl font-bold">{review.correct}</dd><dt className="text-xs text-[#c7c4f0]">Correct</dt></div>
          <div><dd className="font-display text-2xl font-bold">{review.wrong}</dd><dt className="text-xs text-[#c7c4f0]">Incorrect</dt></div>
          <div><dd className="font-display text-2xl font-bold">{review.unattempted}</dd><dt className="text-xs text-[#c7c4f0]">Not answered</dt></div>
        </dl>
      </div>

      <div className="flex flex-wrap gap-3">
        {canReattempt && <Link href={`/quiz/${quizId}`} className="inline-flex h-11 items-center rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">Reattempt</Link>}
        <Link href="/" className={`inline-flex h-11 items-center rounded-[10px] px-5 text-sm font-semibold ${canReattempt ? 'border border-line-strong bg-white' : 'bg-brand text-white hover:bg-brand-dark'}`}>All quizzes</Link>
      </div>

      <div className="flex flex-col gap-4">
        {review.questions.map((q) => <QuestionReview key={q.id} q={q} userId={userId} quizId={quizId} quizTitle={review.quiz.title} />)}
      </div>
    </div>
  );
}
