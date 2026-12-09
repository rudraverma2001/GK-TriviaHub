export type RichNode = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: RichNode[];
};

export type PaperQuestion = {
  id: string;
  position: number;
  type: 'mcq' | 'one_word';
  body: RichNode;
  image_path: string | null;
  options: string[] | null;
  marks_correct: number;
  marks_wrong: number;
};

export type Paper = {
  quiz: { id: string; title: string; description: string; duration_minutes: number };
  server_now: string;
  questions: PaperQuestion[];
};

export type AttemptInfo = {
  attempt_id: string;
  started_at: string;
  deadline_at: string;
  server_now: string;
  locked: Record<string, string>;
};

export type ReviewQuestion = PaperQuestion & {
  your_answer: string | null;
  is_answered: boolean;
  is_correct: boolean;
  earned: number;
  correct_option: number | null;
  correct_text: string | null;
  explanation: RichNode | null;
  is_time_sensitive: boolean;
  time_sensitive_note: string | null;
  answer_corrected?: boolean;
  answer_updated_at: string | null;
  my_vote?: number | null;
  my_challenge_open?: boolean;
};

export type Review = {
  quiz: { id: string; title: string };
  score: number;
  max_score: number;
  correct: number;
  wrong: number;
  unattempted: number;
  submitted_at?: string;
  questions: ReviewQuestion[];
};

export type QuizCard = {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  released_at: string | null;
  category_id: string | null;
  category_name: string | null;
  collection_id: string | null;
  question_count: number;
  total_marks: number;
};
