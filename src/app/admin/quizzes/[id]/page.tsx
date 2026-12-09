import { notFound } from 'next/navigation';
import { QuizBuilder } from '@/features/quizzes/builder/QuizBuilder';
import { fetchBuilderQuestions } from '@/features/quizzes/builder/model';
import { loadBuilderLookups } from '@/lib/admin/builderData';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit quiz' };

export default async function EditQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [quiz, items, stats, lookups] = await Promise.all([
    supabase.from('quizzes').select('*').eq('id', id).maybeSingle(),
    supabase.from('quiz_questions').select('question_id, position, marks_correct, marks_wrong').eq('quiz_id', id).order('position'),
    supabase.from('quiz_insights').select('submitted_attempts').eq('quiz_id', id).maybeSingle(),
    loadBuilderLookups(),
  ]);
  if (!quiz.data) notFound();
  const rows = items.data ?? [];
  const marks = Object.fromEntries(rows.map((r) => [r.question_id, { correct: String(Number(r.marks_correct)), wrong: String(Number(r.marks_wrong)) }]));
  const questions = await fetchBuilderQuestions(supabase, rows.map((r) => r.question_id), marks);
  const z = quiz.data;
  return (
    <QuizBuilder key={`${z.id}-${z.status}-${rows.length}-${z.title}`} {...lookups}
      initial={{
        id: z.id, title: z.title, description: z.description, minutes: String(z.duration_minutes), categoryId: z.category_id ?? '',
        collectionId: z.collection_id ?? '', status: z.status, attempts: stats.data?.submitted_attempts ?? 0, questions,
      }} />
  );
}
