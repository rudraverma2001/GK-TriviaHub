import { QuizBuilder } from '@/features/quizzes/builder/QuizBuilder';
import { loadBuilderLookups } from '@/lib/admin/builderData';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New quiz' };

export default async function NewQuizPage() {
  const lookups = await loadBuilderLookups();
  return (
    <QuizBuilder {...lookups}
      initial={{ id: null, title: '', description: '', minutes: '30', categoryId: '', collectionId: '', status: 'draft', attempts: 0, questions: [] }} />
  );
}
