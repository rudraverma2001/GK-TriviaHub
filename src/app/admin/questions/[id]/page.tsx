import { notFound } from 'next/navigation';
import { QuestionEditor } from '@/features/questions/QuestionEditor';
import { loadQuestionForEditor } from '@/features/questions/load';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit question' };

export default async function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [loaded, cats, tags, setting, updated] = await Promise.all([
    loadQuestionForEditor(supabase, id),
    supabase.from('categories').select('id, name').order('name'),
    supabase.from('tags').select('id, name').order('name'),
    supabase.from('app_settings').select('value').eq('key', 'time_sensitive_default_note').maybeSingle(),
    supabase.from('questions').select('updated_at').eq('id', id).maybeSingle(),
  ]);
  if (!loaded) notFound();
  return <QuestionEditor key={`${id}-${updated.data?.updated_at}`} initial={loaded.initial} categories={cats.data ?? []} tags={tags.data ?? []}
           defaultNote={String(setting.data?.value ?? '')} usage={loaded.usage} />;
}
