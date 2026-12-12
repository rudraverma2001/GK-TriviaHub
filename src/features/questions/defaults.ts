// Plain (non-client) module so server pages can call blankQuestion() directly.
import type { Difficulty } from '@/lib/difficulty';
import type { RichNode } from '@/features/quizzes/types';

export type EditorInitial = {
  id: string | null;
  type: 'mcq' | 'one_word';
  body: RichNode | null; bodyText: string; imagePath: string | null;
  options: string[]; correctOption: number | null; accepted: string[];
  difficulty: Difficulty; categoryId: string | null; tagIds: string[];
  explanation: RichNode | null; timeSensitive: boolean; note: string;
  status: 'draft' | 'saved';
};

export const blankQuestion = (): EditorInitial => ({
  id: null, type: 'mcq', body: null, bodyText: '', imagePath: null, options: ['', '', '', ''], correctOption: null,
  accepted: [''], difficulty: 'medium', categoryId: null, tagIds: [], explanation: null, timeSensitive: false, note: '', status: 'saved',
});
