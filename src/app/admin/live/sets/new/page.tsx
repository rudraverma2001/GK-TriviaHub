import { QuizBuilder } from '@/features/quizzes/builder/QuizBuilder';
import { loadBuilderLookups } from '@/lib/admin/builderData';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New live set' };

export default async function NewLiveSetPage() {
  const lookups = await loadBuilderLookups();
  return (
    <QuizBuilder live {...lookups}
      initial={{ id: null, title: '', description: '', minutes: '30', categoryId: '', collectionId: '', status: 'draft', attempts: 0, questions: [] }} />
  );
}
