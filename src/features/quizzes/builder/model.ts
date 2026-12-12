import type { Difficulty } from '@/lib/difficulty';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { RichNode } from '@/features/quizzes/types';

/** One question as the quiz builder shows it. Marks stay as text while the admin is typing. */
export type BuilderQuestion = {
  id: string;
  type: 'mcq' | 'one_word';
  bodyText: string;
  difficulty: Difficulty;
  category: string | null;
  inBank: boolean;
  options: string[];
  correctOption: number | null;
  accepted: string[];
  explanation: RichNode | null;
  marksCorrect: string;
  marksWrong: string;
};

export type QuizStatus = 'draft' | 'released' | 'archived';
export const DEFAULT_MARKS = { correct: '1', wrong: '0' } as const;

/** Marks with at most 2 decimals, never negative. Returns null when the text is not a valid number. */
export function parseMarks(text: string): number | null {
  const v = text.trim();
  if (v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1000) return null;
  return Math.round(n * 100) / 100;
}

export function totalMarks(list: BuilderQuestion[]): number {
  return list.reduce((sum, q) => sum + (parseMarks(q.marksCorrect) ?? 0), 0);
}

/** Moves one item to a new place. Returns the same list if nothing would change. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export type QuestionRow = {
  id: string; type: 'mcq' | 'one_word'; body_text: string; difficulty: BuilderQuestion['difficulty'];
  in_bank: boolean; options: unknown; category: { name: string } | null;
};
export type AnswerRow = { question_id: string; correct_option: number | null; accepted_answers: string[] | null; explanation: RichNode | null };

export function toBuilderQuestion(q: QuestionRow, a: AnswerRow | undefined, marks: { correct: string; wrong: string } = DEFAULT_MARKS): BuilderQuestion {
  return {
    id: q.id, type: q.type, bodyText: q.body_text, difficulty: q.difficulty, category: q.category?.name ?? null, inBank: q.in_bank,
    options: q.type === 'mcq' && Array.isArray(q.options) ? (q.options as string[]) : [],
    correctOption: a?.correct_option ?? null, accepted: a?.accepted_answers ?? [], explanation: a?.explanation ?? null,
    marksCorrect: marks.correct, marksWrong: marks.wrong,
  };
}

/** Loads full details for some questions, in the order of `ids`. Works with the browser or the server client. */
export async function fetchBuilderQuestions(
  supabase: SupabaseClient, ids: string[], marksById: Record<string, { correct: string; wrong: string }> = {},
): Promise<BuilderQuestion[]> {
  if (ids.length === 0) return [];
  const [qs, answers] = await Promise.all([
    supabase.from('questions').select('id, type, body_text, difficulty, in_bank, options, category:categories(name)').in('id', ids),
    supabase.from('question_answers').select('question_id, correct_option, accepted_answers, explanation').in('question_id', ids),
  ]);
  if (qs.error) throw new Error(qs.error.message);
  const rows = new Map((qs.data as unknown as QuestionRow[]).map((q) => [q.id, q]));
  const keys = new Map(((answers.data ?? []) as AnswerRow[]).map((a) => [a.question_id, a]));
  return ids.flatMap((id) => {
    const q = rows.get(id);
    return q ? [toBuilderQuestion(q, keys.get(id), marksById[id])] : [];
  });
}

/** Everything wrong with a quiz that must be fixed before saving, or null when it is fine. */
export function validateQuiz(d: { title: string; description: string; minutes: string }, list: BuilderQuestion[], forRelease: boolean): string | null {
  if (!d.title.trim()) return 'Give the quiz a title.';
  if (d.title.trim().length > 120) return 'The title can be at most 120 characters.';
  if (d.description.length > 500) return 'The description can be at most 500 characters.';
  const minutes = Number(d.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) return 'The timer must be a whole number of minutes between 1 and 600.';
  for (const [i, q] of list.entries()) {
    if (parseMarks(q.marksCorrect) === null || parseMarks(q.marksWrong) === null) return `Question ${i + 1}: marks must be a number, zero or more.`;
  }
  if (forRelease && list.length === 0) return 'Add at least one question before releasing.';
  return null;
}
