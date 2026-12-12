import { RichContent, hasRichText } from '@/components/rich/RichContent';
import type { BuilderQuestion } from './model';

const LETTERS = ['A', 'B', 'C', 'D'];

/** The question text, options (or accepted answers) and explanation. `showAnswers` false hides everything that gives the answer away. */
export function QuestionBody({ q, showAnswers }: { q: BuilderQuestion; showAnswers: boolean }) {
  return (
    <>
      <p className="whitespace-pre-wrap break-words text-[15px] font-medium leading-relaxed">{q.bodyText}</p>

      {q.type === 'mcq' ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o, i) => {
            const right = showAnswers && q.correctOption === i;
            return (
              <li key={i} className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-sm ${right ? 'border-good bg-[#f0fdf4]' : 'border-line'}`}>
                <span className={`flex size-6 flex-none items-center justify-center rounded-md text-xs font-bold ${right ? 'bg-good text-white' : 'bg-[#ecebf3]'}`}>{LETTERS[i]}</span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{o}</span>
                {right && <span className="flex-none text-xs font-bold text-good">Correct</span>}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-muted">{showAnswers ? 'Accepted answers' : 'Learners type a one-word answer'}</span>
          {showAnswers && q.accepted.map((a) => <span key={a} className="rounded-lg border border-good bg-[#f0fdf4] px-2.5 py-1 break-words">{a}</span>)}
        </div>
      )}

      {showAnswers && hasRichText(q.explanation) ? (
        <div className="rounded-lg bg-cream p-3 text-sm">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Explanation · shown with results</span>
          <RichContent doc={q.explanation} className="mt-1" />
        </div>
      ) : null}
    </>
  );
}
