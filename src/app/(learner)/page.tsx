import { HomeBrowser } from '@/features/quizzes/HomeBrowser';
import type { QuizCard } from '@/features/quizzes/types';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  const [quizzes, collections, results] = await Promise.all([
    supabase.from('quiz_cards').select('*').order('released_at', { ascending: false }),
    supabase.from('collections').select('id, name').order('position').order('name'),
    auth.user
      ? supabase.from('attempts').select('quiz_id, score, max_score').eq('status', 'submitted')
      : Promise.resolve({ data: [] as { quiz_id: string; score: number; max_score: number }[], error: null }),
  ]);

  if (quizzes.error) {
    return <p role="alert" className="rounded-xl bg-[#fde2e4] p-4 text-danger">Could not load quizzes. Please try again in a moment.</p>;
  }
  return (
    <HomeBrowser
      quizzes={(quizzes.data ?? []) as QuizCard[]}
      collections={collections.data ?? []}
      results={results.data ?? []}
    />
  );
}
