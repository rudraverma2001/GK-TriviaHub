/** The five difficulty levels, easiest first. Names and colours live here only. */
export const DIFFICULTIES = [
  { value: 'easy', label: 'Easy', chip: 'bg-[#dcfce7] text-[#166534]' },
  { value: 'easy_plus', label: 'Easy+', chip: 'bg-[#cffafe] text-[#155e75]' },
  { value: 'medium', label: 'Medium', chip: 'bg-[#fef9c3] text-[#854d0e]' },
  { value: 'medium_plus', label: 'Medium+', chip: 'bg-[#ffedd5] text-[#9a3412]' },
  { value: 'hard', label: 'Hard', chip: 'bg-[#fee2e2] text-[#991b1b]' },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number]['value'];

const byValue = new Map<string, (typeof DIFFICULTIES)[number]>(DIFFICULTIES.map((d) => [d.value, d]));
export const difficultyLabel = (v: string) => byValue.get(v)?.label ?? v;
export const difficultyChip = (v: string) => byValue.get(v)?.chip ?? 'bg-[#ecebf3] text-ink';
