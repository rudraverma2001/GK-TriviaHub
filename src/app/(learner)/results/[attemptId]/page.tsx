import { notFound } from 'next/navigation';
import { ReviewView } from '@/features/results/ReviewView';
import type { Review } from '@/features/quizzes/types';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Results' };

export default async function ResultsPage({ params, searchParams }: { params: Promise<{ attemptId: string }>; searchParams: Promise<{ late?: string }> }) {
  const { attemptId } = await params;
  const { late } = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  const { data, error } = await supabase.rpc('get_attempt_review', { p_attempt_id: attemptId });
  if (error || !data) notFound();
  const review = data as Review;
  // Only admins can reattempt (for testing). Everyone else has one attempt per quiz.
  const { data: profile } = auth.user ? await supabase.from('profiles').select('role').eq('id', auth.user.id).single() : { data: null };
  return (
    <>
      {late && (
        <p role="status" className="mx-auto mb-5 max-w-[860px] rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          Time ran out while you were away. Your locked answers were submitted.
        </p>
      )}
      <ReviewView review={review} userId={auth.user?.id ?? null} quizId={review.quiz.id} canReattempt={profile?.role === 'admin'} />
    </>
  );
}
