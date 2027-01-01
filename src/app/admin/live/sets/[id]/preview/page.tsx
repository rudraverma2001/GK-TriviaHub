import { notFound, redirect } from 'next/navigation';
import { QuizPreview } from '@/features/quizzes/builder/QuizPreview';
import { fetchBuilderQuestions } from '@/features/quizzes/builder/model';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Preview live set' };

export default async function PreviewLiveSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [quiz, items, room] = await Promise.all([
    supabase.from('quizzes').select('id, title, status, kind').eq('id', id).maybeSingle(),
    supabase.from('quiz_questions').select('question_id, position').eq('quiz_id', id).order('position'),
    supabase.from('live_rooms').select('id').eq('set_id', id).maybeSingle(),
  ]);
  if (!quiz.data || quiz.data.kind !== 'live_set') notFound();
  if (room.data) redirect(`/admin/live/rooms/${room.data.id}`); // a set in a room can no longer be changed
  const rows = items.data ?? [];
  const questions = await fetchBuilderQuestions(supabase, rows.map((r) => r.question_id));
  const z = quiz.data;
  return <QuizPreview live key={`${z.id}-${rows.map((r) => r.question_id).join('')}`} quizId={z.id} title={z.title} status={z.status} minutes={0} questions={questions} />;
}
