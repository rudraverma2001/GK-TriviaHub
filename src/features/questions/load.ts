import type { SupabaseClient } from '@supabase/supabase-js';
import type { EditorInitial, Usage } from './QuestionEditor';

/** Everything the question editor needs for one saved question. Works with the server or the browser client. */
export async function loadQuestionForEditor(supabase: SupabaseClient, id: string): Promise<{ initial: EditorInitial; usage: Usage } | null> {
  const [q, a, qt, usage] = await Promise.all([
    supabase.from('questions').select('*').eq('id', id).maybeSingle(),
    supabase.from('question_answers').select('*').eq('question_id', id).maybeSingle(),
    supabase.from('question_tags').select('tag_id').eq('question_id', id),
    supabase.rpc('get_question_usage', { p_question_id: id }),
  ]);
  if (!q.data) return null;
  const d = q.data, k = a.data;
  const initial: EditorInitial = {
    id: d.id, type: d.type, body: d.body, bodyText: d.body_text, imagePath: d.image_path,
    options: d.type === 'mcq' ? (d.options as string[]) : ['', '', '', ''],
    correctOption: k?.correct_option ?? null, accepted: k?.accepted_answers?.length ? k.accepted_answers : [''],
    difficulty: d.difficulty, categoryId: d.category_id, tagIds: (qt.data ?? []).map((r: { tag_id: string }) => r.tag_id),
    explanation: k?.explanation ?? null, timeSensitive: k?.is_time_sensitive ?? false, note: k?.time_sensitive_note ?? '', status: d.status,
  };
  return { initial, usage: (usage.data ?? []) as Usage };
}
