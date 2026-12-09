import { blankQuestion } from '@/features/questions/defaults';
import { QuestionEditor } from '@/features/questions/QuestionEditor';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New question' };

export default async function NewQuestionPage() {
  const supabase = await createClient();
  const [cats, tags, setting] = await Promise.all([
    supabase.from('categories').select('id, name').order('name'),
    supabase.from('tags').select('id, name').order('name'),
    supabase.from('app_settings').select('value').eq('key', 'time_sensitive_default_note').maybeSingle(),
  ]);
  return <QuestionEditor initial={blankQuestion()} categories={cats.data ?? []} tags={tags.data ?? []} defaultNote={String(setting.data?.value ?? '')} usage={[]} />;
}
