import { notFound, redirect } from 'next/navigation';
import { Player } from '@/features/player/Player';
import type { AttemptInfo, Paper } from '@/features/quizzes/types';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quiz' };

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: paper } = await supabase.rpc('get_quiz_paper', { p_quiz_id: id });
  if (!paper) notFound();

  // Signed-in learners get a server-side timer. This also resumes an attempt already in progress.
  const { data: auth } = await getAuthUser(supabase);
  let attempt: AttemptInfo | null = null;
  let viewerName: string | null = null;
  if (auth.user) {
    const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', auth.user.id).single();
    viewerName = profile?.display_name || auth.user.email || 'You';
    const { data, error } = await supabase.rpc('start_attempt', { p_quiz_id: id });
    if (error || !data) redirect(`/quiz/${id}`);
    attempt = data as AttemptInfo;
  }
  return <Player paper={paper as Paper} attempt={attempt} viewerName={viewerName} />;
}
