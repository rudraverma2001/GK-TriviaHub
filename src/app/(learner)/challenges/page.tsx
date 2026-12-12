import { SignInLink } from '@/components/layout/SignInLink';
import { NoticeList, type Notice } from '@/features/challenges/NoticeList';
import { proposedLabel } from '@/features/challenges/types';
import { formatDate } from '@/lib/format';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Challenges' };

type Pending = {
  id: string; proposed_answer: string; created_at: string;
  question: { body_text: string; type: 'mcq' | 'one_word'; options: string[] | null } | null; quiz: { title: string } | null;
};

export default async function ChallengesPage() {
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  if (!auth.user) {
    return (
      <div className="mx-auto flex max-w-[760px] flex-col gap-3">
        <h1 className="font-display text-3xl font-bold">Your challenges</h1>
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          Challenges need a signed-in account. Guests can take quizzes but can&apos;t challenge answers.{' '}
          <SignInLink className="font-semibold text-brand underline">Sign in</SignInLink>
        </p>
      </div>
    );
  }

  await supabase.rpc('purge_my_notices'); // decisions disappear 24 hours after they were first opened
  const [pending, notices] = await Promise.all([
    supabase.from('challenges').select('id, proposed_answer, created_at, question:questions(body_text, type, options), quiz:quizzes(title)')
      .eq('user_id', auth.user.id).eq('status', 'open').order('created_at', { ascending: false }),
    supabase.from('challenge_notices').select('id, quiz_title, question_snippet, decision, admin_comment, created_at, seen_at, purge_at')
      .order('created_at', { ascending: false }),
  ]);
  const waiting = (pending.data ?? []) as unknown as Pending[];

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-bold">Your challenges</h1>
        <p className="text-muted">Challenges you&apos;ve sent, and what the quiz master decided.</p>
      </div>

      <section aria-labelledby="waiting" className="flex flex-col gap-3">
        <h2 id="waiting" className="font-display text-lg font-semibold">Waiting for a decision</h2>
        {waiting.length === 0 && <p className="rounded-xl border border-dashed border-[#9c9ab8] bg-white p-5 text-sm text-muted">Nothing waiting. You can challenge an answer from the review page after a quiz.</p>}
        {waiting.map((c) => (
          <article key={c.id} className="flex flex-col gap-1.5 rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-words text-xs font-bold uppercase tracking-wide text-muted">{c.quiz?.title}</span>
              <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-semibold text-[#92400e]">Pending</span>
            </div>
            <p className="whitespace-pre-wrap break-words font-semibold">{c.question?.body_text}</p>
            <p className="break-words text-sm text-muted">
              You proposed {c.question ? proposedLabel(c.question.type, c.proposed_answer, c.question.options) : c.proposed_answer} · sent {formatDate(c.created_at)}
            </p>
          </article>
        ))}
      </section>

      <section aria-labelledby="decisions" className="flex flex-col gap-3">
        <h2 id="decisions" className="font-display text-lg font-semibold">Decisions</h2>
        <NoticeList notices={(notices.data ?? []) as Notice[]} />
        <p className="text-sm text-muted">A decision disappears 24 hours after you first open it.</p>
      </section>
    </div>
  );
}
