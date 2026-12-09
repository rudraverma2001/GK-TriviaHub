import { notFound } from 'next/navigation';
import { QuestionEditor, type EditorInitial, type Usage } from '@/features/questions/QuestionEditor';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit question' };

export default async function EditQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [q, a, qt, cats, tags, setting, usage] = await Promise.all([
    supabase.from('questions').select('*').eq('id', id).maybeSingle(),
    supabase.from('question_answers').select('*').eq('question_id', id).maybeSingle(),
    supabase.from('question_tags').select('tag_id').eq('question_id', id),
    supabase.from('categories').select('id, name').order('name'),
    supabase.from('tags').select('id, name').order('name'),
    supabase.from('app_settings').select('value').eq('key', 'time_sensitive_default_note').maybeSingle(),
    supabase.rpc('get_question_usage', { p_question_id: id }),
  ]);
  if (!q.data) notFound();
  const d = q.data, k = a.data;
  const initial: EditorInitial = {
    id: d.id, type: d.type, body: d.body, bodyText: d.body_text, imagePath: d.image_path,
    options: d.type === 'mcq' ? (d.options as string[]) : ['', '', '', ''],
    correctOption: k?.correct_option ?? null, accepted: k?.accepted_answers?.length ? k.accepted_answers : [''],
    difficulty: d.difficulty, categoryId: d.category_id, tagIds: (qt.data ?? []).map((r) => r.tag_id),
    explanation: k?.explanation ?? null, timeSensitive: k?.is_time_sensitive ?? false, note: k?.time_sensitive_note ?? '', status: d.status,
  };
  return <QuestionEditor key={`${d.id}-${d.updated_at}`} initial={initial} categories={cats.data ?? []} tags={tags.data ?? []}
           defaultNote={String(setting.data?.value ?? '')} usage={(usage.data ?? []) as Usage} />;
}
