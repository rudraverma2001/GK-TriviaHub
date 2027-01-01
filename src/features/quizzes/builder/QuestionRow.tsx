'use client';

import type { SortableHandle } from '@/components/ui/SortableList';
import { difficultyChip, difficultyLabel } from '@/lib/difficulty';
import { QuestionBody } from './QuestionBody';
import { parseMarks, type BuilderQuestion } from './model';

type Props = {
  q: BuilderQuestion; number: number; total: number; locked: boolean;
  onMarks: (field: 'marksCorrect' | 'marksWrong', value: string) => void;
  onMove: (to: number) => void; onRemove: () => void;
  onEdit: () => void;
  /** Live-room sets have no marks. */
  hideMarks?: boolean;
  handle: SortableHandle;
};

function MarksInput({ label, prefix, value, disabled, onChange }: { label: string; prefix: string; value: string; disabled: boolean; onChange: (v: string) => void }) {
  const bad = parseMarks(value) === null;
  return (
    <label className="flex items-center gap-1.5 text-sm font-medium">
      {prefix}
      <input type="number" inputMode="decimal" min={0} step={0.25} value={value} disabled={disabled} aria-label={label} aria-invalid={bad}
             onChange={(e) => onChange(e.target.value)}
             className={`h-9 w-20 rounded-lg border px-2 text-sm disabled:bg-[#f1f0f6] ${bad ? 'border-danger' : 'border-line-strong'}`} />
    </label>
  );
}

export function QuestionRow({ q, number, total, locked, onMarks, onMove, onRemove, onEdit, hideMarks, handle }: Props) {
  const move = 'flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-white text-sm disabled:opacity-30';
  return (
    <article className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 ${handle.dragging ? 'border-brand' : 'border-line'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {!locked && handle.node}
        <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-night font-display text-sm font-bold text-white">{number}</span>
        <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5 text-xs font-semibold">{q.type === 'mcq' ? 'MCQ' : 'One word'}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${difficultyChip(q.difficulty)}`}>{difficultyLabel(q.difficulty)}</span>
        <span className="text-xs font-medium text-muted">{q.inBank ? 'From question bank' : hideMarks ? 'Only in this set' : 'Only in this quiz'}</span>
        <button type="button" onClick={onEdit} className="py-2 text-sm font-semibold text-brand hover:underline">Edit question</button>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {!hideMarks && <>
            <MarksInput label={`Marks for correct, question ${number}`} prefix="Correct +" value={q.marksCorrect} disabled={locked} onChange={(v) => onMarks('marksCorrect', v)} />
            <MarksInput label={`Marks deducted for wrong, question ${number}`} prefix="Wrong −" value={q.marksWrong} disabled={locked} onChange={(v) => onMarks('marksWrong', v)} />
          </>}
          {!locked && (
            <div className="flex gap-1.5">
              <button type="button" className={move} aria-label={`Move question ${number} up`} disabled={number === 1} onClick={() => onMove(number - 2)}>↑</button>
              <button type="button" className={move} aria-label={`Move question ${number} down`} disabled={number === total} onClick={() => onMove(number)}>↓</button>
              <button type="button" className={`${move} text-danger`} aria-label={`Remove question ${number}`} onClick={onRemove}>✕</button>
            </div>
          )}
        </div>
      </div>

      <QuestionBody q={q} showAnswers />
    </article>
  );
}
