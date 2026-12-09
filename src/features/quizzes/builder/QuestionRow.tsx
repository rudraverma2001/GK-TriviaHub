'use client';

import Link from 'next/link';
import { RichContent } from '@/components/rich/RichContent';
import { parseMarks, type BuilderQuestion } from './model';

const LETTERS = ['A', 'B', 'C', 'D'];
const DIFF: Record<string, string> = { easy: 'bg-[#dcfce7] text-good', medium: 'bg-[#fef3c7] text-[#92400e]', hard: 'bg-[#fde2e4] text-danger' };

type Props = {
  q: BuilderQuestion; number: number; total: number; locked: boolean;
  onMarks: (field: 'marksCorrect' | 'marksWrong', value: string) => void;
  onMove: (to: number) => void; onRemove: () => void;
  drag: { onDragStart: () => void; onDragEnd: () => void; onDropHere: () => void; isOver: boolean; onOver: () => void };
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

export function QuestionRow({ q, number, total, locked, onMarks, onMove, onRemove, drag }: Props) {
  const move = 'flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong bg-white text-sm disabled:opacity-30';
  return (
    <article onDragOver={(e) => { e.preventDefault(); drag.onOver(); }} onDrop={(e) => { e.preventDefault(); drag.onDropHere(); }}
             className={`flex flex-col gap-3 rounded-2xl border bg-white p-4 ${drag.isOver ? 'border-brand ring-2 ring-brand/30' : 'border-line'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {!locked && (
          <span draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', q.id); drag.onDragStart(); }} onDragEnd={drag.onDragEnd}
                aria-hidden title="Drag to reorder" className="hidden size-9 cursor-grab items-center justify-center rounded-lg border border-dashed border-[#9c9ab8] text-muted active:cursor-grabbing md:flex">⠿</span>
        )}
        <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-night font-display text-sm font-bold text-white">{number}</span>
        <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5 text-xs font-semibold">{q.type === 'mcq' ? 'MCQ' : 'One word'}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${DIFF[q.difficulty]}`}>{q.difficulty}</span>
        <span className="text-xs font-medium text-muted">{q.inBank ? 'From question bank' : 'Only in this quiz'}</span>
        <Link href={`/admin/questions/${q.id}`} target="_blank" className="text-sm font-semibold text-brand hover:underline">{q.inBank ? 'Open in bank' : 'Open question'}</Link>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <MarksInput label={`Marks for correct, question ${number}`} prefix="Correct +" value={q.marksCorrect} disabled={locked} onChange={(v) => onMarks('marksCorrect', v)} />
          <MarksInput label={`Marks deducted for wrong, question ${number}`} prefix="Wrong −" value={q.marksWrong} disabled={locked} onChange={(v) => onMarks('marksWrong', v)} />
          {!locked && (
            <div className="flex gap-1.5">
              <button type="button" className={move} aria-label={`Move question ${number} up`} disabled={number === 1} onClick={() => onMove(number - 2)}>↑</button>
              <button type="button" className={move} aria-label={`Move question ${number} down`} disabled={number === total} onClick={() => onMove(number)}>↓</button>
              <button type="button" className={`${move} text-danger`} aria-label={`Remove question ${number}`} onClick={onRemove}>✕</button>
            </div>
          )}
        </div>
      </div>

      <p className="whitespace-pre-wrap break-words text-[15px] font-medium leading-relaxed">{q.bodyText}</p>

      {q.type === 'mcq' ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o, i) => {
            const right = q.correctOption === i;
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
          <span className="font-semibold text-muted">Accepted answers</span>
          {q.accepted.map((a) => <span key={a} className="rounded-lg border border-good bg-[#f0fdf4] px-2.5 py-1 break-words">{a}</span>)}
        </div>
      )}

      {q.explanation?.content?.length ? (
        <div className="rounded-lg bg-cream p-3 text-sm">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Explanation · shown with results</span>
          <RichContent doc={q.explanation} className="mt-1" />
        </div>
      ) : null}
    </article>
  );
}
