import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { GUEST_COOKIE } from '@/lib/guest';
import { HomeBrowser, type Result, type Running } from '@/features/quizzes/HomeBrowser';
import type { QuizCard } from '@/features/quizzes/types';
import { createClient, getAuthUser } from '@/lib/supabase/server';

type HomeState = { server_now: string; running: Running[]; results: Result[] };

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  // Someone who just arrived (not signed in, not browsing as a guest) starts on the sign-in page.
  if (!auth.user && !(await cookies()).has(GUEST_COOKIE)) redirect('/sign-in');
  const [quizzes, collections, mine] = await Promise.all([
    supabase.from('quiz_cards').select('*').order('released_at', { ascending: false }),
    supabase.from('collections').select('id, name').order('position').order('name'),
    // closes attempts whose time ran out, then lists the ones still running and the saved results
    auth.user ? supabase.rpc('get_my_home_state') : Promise.resolve({ data: null }),
  ]);
  const profile = auth.user ? (await supabase.from('profiles').select('role').eq('id', auth.user.id).single()).data : null;
  const state = (mine.data as HomeState | null) ?? { server_now: new Date().toISOString(), running: [], results: [] };

  if (quizzes.error) {
    return <p role="alert" className="rounded-xl bg-[#fde2e4] p-4 text-danger">Could not load quizzes. Please try again in a moment.</p>;
  }
  return (
    <HomeBrowser
      quizzes={(quizzes.data ?? []) as QuizCard[]}
      collections={collections.data ?? []}
      results={state.results}
      running={state.running}
      serverNow={state.server_now}
      guest={!auth.user}
      canReattempt={profile?.role === 'admin'}
    />
  );
}
