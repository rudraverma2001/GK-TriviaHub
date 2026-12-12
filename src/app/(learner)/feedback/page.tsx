import { SignInLink } from '@/components/layout/SignInLink';
import { FeedbackForm } from '@/features/feedback/FeedbackForm';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Feedback' };

export default async function FeedbackPage() {
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  const quizzes = auth.user ? (await supabase.from('quiz_cards').select('id, title').order('title')).data ?? [] : [];

  return (
    <div className="mx-auto flex max-w-[680px] flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-bold">Feedback</h1>
        <p className="text-muted">Tell the quiz master what you liked and what could be better.</p>
      </div>
      {auth.user ? <FeedbackForm quizzes={quizzes} /> : (
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          Feedback needs a signed-in account. Guests can take quizzes but can&apos;t send feedback.{' '}
          <SignInLink className="font-semibold text-brand underline">Sign in</SignInLink>
        </p>
      )}
      <div className="rounded-xl bg-[#ecebf3] p-4 text-sm leading-relaxed">
        <strong>Rate single questions too.</strong> When you review your answers after a quiz, each question has a thumbs up and thumbs down so the quiz master knows which ones you liked.
      </div>
    </div>
  );
}
