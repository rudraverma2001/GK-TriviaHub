import type { ReactNode } from 'react';
import { RichContent, questionImageUrl } from '@/components/rich/RichContent';
import { formatMarks } from '@/lib/format';
import type { PaperQuestion } from '@/features/quizzes/types';
import { LockIcon } from './QuestionNav';
import type { QState } from './usePlayer';

const LETTERS = ['A', 'B', 'C', 'D'];

export function QuestionPanel({
  q, number, total, state, pick, lockedAnswer, onPick, disabled, footer,
}: {
  q: PaperQuestion; number: number; total: number; state: QState; pick: string; lockedAnswer?: string;
  onPick: (value: string) => void; disabled: boolean; footer?: ReactNode;
}) {
  const image = questionImageUrl(q.image_path);
  const shown = lockedAnswer ?? pick;
  return (
    <section aria-labelledby="qtitle" className="calm-panel calm-fade flex flex-col gap-5 rounded-2xl border border-line bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span id="qtitle">Question {number} of {total}</span>
        <span className="font-semibold text-night-2">
          +{formatMarks(q.marks_correct)}{Number(q.marks_wrong) > 0 ? ` / −${formatMarks(q.marks_wrong)}` : ' · no penalty'}
        </span>
      </div>

      <RichContent doc={q.body} className="font-display text-xl font-semibold leading-snug sm:text-[22px]" />
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="max-h-80 max-w-full self-start rounded-xl border border-line object-contain" />
      )}

      {q.type === 'mcq' && q.options ? (
        <div role="radiogroup" aria-label="Answer options" className="grid gap-3 sm:grid-cols-2">
          {q.options.map((text, i) => {
            const chosen = shown === String(i);
            const isLocked = state === 'locked' && chosen;
            const cls = isLocked
              ? 'border-locked bg-locked text-white'
              : chosen
                ? 'border-picked bg-picked-soft text-ink'
                : 'calm-option border-line bg-white text-ink hover:border-line-strong';
            const badge = isLocked ? 'bg-black/25 text-white' : chosen ? 'bg-picked text-white' : 'bg-[#ecebf3] text-[#3b3a55]';
            return (
              <button key={i} type="button" role="radio" aria-checked={chosen}
                      disabled={disabled || state === 'locked'} onClick={() => onPick(String(i))}
                      className={`flex min-h-[52px] items-stretch overflow-hidden rounded-xl border-2 transition-all duration-200 text-left text-[15px] disabled:cursor-default ${cls} ${state === 'locked' && !chosen ? 'opacity-60' : ''}`}>
                <span className={`flex w-10 flex-none items-center justify-center self-stretch font-bold ${badge}`}>{LETTERS[i]}</span>
                <span className="min-w-0 flex-1 break-words px-3.5 py-3">{text}</span>
                {isLocked && <span className="flex items-center pr-3.5"><LockIcon size={16} /></span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor="oneword" className="text-sm font-semibold">Your answer</label>
          <div className={`flex items-center rounded-xl border-2 ${state === 'locked' ? 'border-locked bg-locked text-white' : 'border-line-strong bg-white'}`}>
            <input id="oneword" type="text" value={shown} maxLength={100} autoComplete="off" autoCapitalize="off" spellCheck={false}
                   disabled={disabled || state === 'locked'} onChange={(e) => onPick(e.target.value)} placeholder="Type your answer"
                   className="h-[52px] min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-[#6b6985] disabled:opacity-100" />
            {state === 'locked' && <span className="pr-4"><LockIcon size={16} /></span>}
          </div>
          <p className="text-[13px] text-muted">Spelling counts · not case-sensitive · extra spaces ignored</p>
        </div>
      )}
      {footer}
    </section>
  );
}
