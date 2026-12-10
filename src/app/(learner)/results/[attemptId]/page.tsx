import { notFound } from 'next/navigation';
import { ReviewView } from '@/features/results/ReviewView';
import type { Review } from '@/features/quizzes/types';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Results' };

export default async function ResultsPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  const { data, error } = await supabase.rpc('get_attempt_review', { p_attempt_id: attemptId });
  if (error || !data) notFound();
  const review = data as Review;
  return <ReviewView review={review} userId={auth.user?.id ?? null} quizId={review.quiz.id} />;
}
