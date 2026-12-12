import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDate, formatMarks } from '@/lib/format';
import { SignInLink } from '@/components/layout/SignInLink';
import { GuestBegin } from '@/features/results/GuestBegin';
import type { QuizCard } from '@/features/quizzes/types';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type State = {
  submitted: { attempt_id: string; score: number; max_score: number; submitted_at: string } | null;
  in_progress: { attempt_id: string; deadline_at: string } | null;
};

export default async function StartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: auth }, { data: quiz }] = await Promise.all([
    getAuthUser(supabase),
    supabase.from('quiz_cards').select('*').eq('id', id).maybeSingle(),
  ]);
  if (!quiz) notFound();
  const q = quiz as QuizCard;

  let state: State = { submitted: null, in_progress: null };
  let isAdmin = false;
  if (auth.user) {
    const [{ data }, { data: profile }] = await Promise.all([
      supabase.rpc('get_my_quiz_state', { p_quiz_id: id }),
      supabase.from('profiles').select('role').eq('id', auth.user.id).single(),
    ]);
    if (data) state = data as State;
    isAdmin = profile?.role === 'admin';
  }
  // One attempt per learner. Admins can reattempt, to test their own quizzes.
  const mode = !auth.user ? 'guest' : state.in_progress ? 'resume' : state.submitted ? (isAdmin ? 'reattempt' : 'done') : 'new';

  const stats = [
    { value: q.question_count, label: 'questions' },
    { value: q.duration_minutes, label: 'minutes' },
    { value: formatMarks(q.total_marks), label: 'marks' },
  ];
  const rules = [
    'One question at a time. Jump around with the question list.',
    'Lock an answer to count it. Only locked answers are scored, and a locked answer cannot be changed.',
    'The timer starts when you press the button below and keeps running if you leave.',
    'At zero your quiz is submitted automatically and nothing more can be locked.',
    'Correct answers, your score and explanations appear after you submit.',
  ];

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <Link href="/" className="inline-block py-2 text-sm font-semibold text-brand underline">&larr; All quizzes</Link>
      <div className="flex flex-col gap-2">
        <h1 className="break-words font-display text-3xl font-bold sm:text-4xl">Before you begin</h1>
        <p className="break-words text-lg font-semibold">{q.title}</p>
        {q.description && <p className="break-words text-muted">{q.description}</p>}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-white p-4 text-center">
            <div className="font-display text-3xl font-bold">{s.value}</div>
            <div className="text-sm text-muted">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-[#dcfce7] p-4 text-[#166534]"><strong>Correct</strong><p className="text-sm">Earns the marks shown on the question.</p></div>
        <div className="rounded-xl bg-[#ffe4e6] p-4 text-danger"><strong>Wrong</strong><p className="text-sm">Can lose marks. Some questions have no penalty.</p></div>
        <div className="rounded-xl bg-[#ecebf3] p-4 text-[#3b3a55]"><strong>Skipped</strong><p className="text-sm">Scores 0. Picks you did not lock count as skipped.</p></div>
      </div>

      <ul className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-5 text-[15px] leading-relaxed">
        {rules.map((r) => <li key={r} className="flex gap-2.5"><span aria-hidden className="text-good">✓</span><span>{r}</span></li>)}
      </ul>

      {mode === 'done' && state.submitted && (
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          You have already attempted this quiz. You scored <strong>{formatMarks(state.submitted.score)} / {formatMarks(state.submitted.max_score)}</strong> on {formatDate(state.submitted.submitted_at)}. Each quiz can be attempted once.
        </p>
      )}
      {mode === 'reattempt' && state.submitted && (
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          You scored <strong>{formatMarks(state.submitted.score)} / {formatMarks(state.submitted.max_score)}</strong> on {formatDate(state.submitted.submitted_at)}.
          Your old result stays until you submit this new attempt, then it is replaced. (Only admins can reattempt.){' '}
          <Link href={`/results/${state.submitted.attempt_id}`} className="font-semibold text-brand underline">Review your answers</Link>
        </p>
      )}
      {mode === 'resume' && (
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          You have an attempt in progress. The timer kept running, and your locked answers are saved.
        </p>
      )}
      {mode === 'guest' && (
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          You are a guest. You can take this quiz once in this browser. Your result stays on this device. To add it to your account, tap Sign in from this site after you finish, and complete signing in within 3 hours.{' '}
          <SignInLink href={`/sign-in?next=${encodeURIComponent(`/quiz/${id}`)}`} className="font-semibold text-brand underline">Sign in</SignInLink> to keep your results.
        </p>
      )}

      {mode === 'done' && state.submitted ? (
        <Link href={`/results/${state.submitted.attempt_id}`} className="inline-flex h-[52px] items-center justify-center rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-dark">
          Review your answers
        </Link>
      ) : mode === 'guest' ? (
        <GuestBegin quizId={id} />
      ) : (
        <Link
          href={`/quiz/${id}/play${mode === 'resume' && state.in_progress ? `?resume=${state.in_progress.attempt_id}` : ''}`}
          prefetch={false}
          className="inline-flex h-[52px] items-center justify-center rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-dark"
        >
          {mode === 'resume' ? 'Resume quiz' : mode === 'reattempt' ? 'Begin new attempt' : 'Begin quiz'}
        </Link>
      )}
    </div>
  );
}
