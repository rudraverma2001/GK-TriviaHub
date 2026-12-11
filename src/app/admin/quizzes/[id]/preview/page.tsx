import { notFound } from 'next/navigation';
import { QuizPreview } from '@/features/quizzes/builder/QuizPreview';
import { fetchBuilderQuestions } from '@/features/quizzes/builder/model';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Preview quiz' };

export default async function PreviewQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [quiz, items] = await Promise.all([
    supabase.from('quizzes').select('id, title, status, duration_minutes').eq('id', id).maybeSingle(),
    supabase.from('quiz_questions').select('question_id, position, marks_correct, marks_wrong').eq('quiz_id', id).order('position'),
  ]);
  if (!quiz.data) notFound();
  const rows = items.data ?? [];
  const marks = Object.fromEntries(rows.map((r) => [r.question_id, { correct: String(Number(r.marks_correct)), wrong: String(Number(r.marks_wrong)) }]));
  const questions = await fetchBuilderQuestions(supabase, rows.map((r) => r.question_id), marks);
  const z = quiz.data;
  return <QuizPreview key={`${z.id}-${rows.map((r) => r.question_id).join('')}`} quizId={z.id} title={z.title} status={z.status} minutes={z.duration_minutes} questions={questions} />;
}
