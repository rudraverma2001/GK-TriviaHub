import type { RichNode } from '@/features/quizzes/types';

/** What the server tells the screens about a room. The contestant's copy never holds the answer before it is revealed. */
export type LiveState = {
  room_id: string; code: string;
  phase: 'lobby' | 'blank' | 'question' | 'options' | 'locked' | 'revealed' | 'ended';
  index: number; total: number; stage: 1 | 2 | 3;
  points: number[]; cleared: number;
  picked: number | null; locked_option: number | null; timed_out: boolean;
  limit_ms: number | null; remaining_ms: number | null; running: boolean;
  /** The clock starts this many ms from now (the short breather after 50:50 or a hint). */
  delay_ms: number;
  quit_requested: boolean; quit_confirmed: boolean; quit_prompt: boolean; banked: number; current: number;
  outcome: 'won' | 'out' | 'timeout' | 'quit' | null; final_points: number | null;
  contestant_name: string | null; contestant_joined: boolean;
  lifelines: Lifeline[]; lifelines_used: Lifeline[]; lifeline_request: Lifeline | null; lifeline_active: Lifeline | null;
  removed: number[]; hint: string | null;
  /** Host only, while removing options in 50:50: the option that must stay. */
  protected_option?: number;
  question?: { body: RichNode; image_path: string | null; options: string[] | null };
  answer?: { correct_option: number | null; explanation: RichNode | null; was_correct: boolean | null };
  set_title?: string;
  questions?: { n: number; text: string; difficulty: string }[];
};

export type Lifeline = 'fifty' | 'hint' | 'companion';
export const LIFELINES: { key: Lifeline; label: string; help: string }[] = [
  { key: 'fifty', label: '50:50', help: 'Two wrong options are taken away' },
  { key: 'hint', label: 'Hint', help: 'The quiz master gives a hint' },
  { key: 'companion', label: 'Ask a companion', help: 'Timer stops until the companion has helped' },
];

export const STAGE_LABEL = { 1: 'Stage 1 · 45 seconds', 2: 'Stage 2 · 60 seconds', 3: 'Stage 3 · no timer' } as const;
/** Questions in a set: stage 1 = 1–2, stage 2 = 3–7, stage 3 = 8–12. */
export const LIVE_QUESTIONS = 12;
export const CHECKPOINTS = [2, 7] as const; // the last question of stage 1 and stage 2
export const DEFAULT_POINTS = [5000, 10000, 20000, 50000, 100000, 300000, 500000, 1000000, 2000000, 5000000, 10000000, 70000000];

/** 1,00,000 style grouping; whole crores read "7 crore". */
export function formatPoints(n: number): string {
  if (n >= 10000000 && n % 10000000 === 0) return `${n / 10000000} crore`;
  return n.toLocaleString('en-IN');
}

export const LETTERS = ['A', 'B', 'C', 'D'];
