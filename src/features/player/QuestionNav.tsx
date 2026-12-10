import type { PaperQuestion } from '@/features/quizzes/types';
import type { QState } from './usePlayer';

const TILE: Record<QState, string> = {
  none: 'border-line-strong bg-white text-ink',
  selected: 'border-picked bg-picked-soft text-picked',
  locked: 'border-locked bg-locked text-white',
};

export function LockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" />
    </svg>
  );
}

export function Legend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      <li className="flex items-center gap-1.5"><span className="size-3.5 rounded border border-line-strong bg-white" />Not answered</li>
      <li className="flex items-center gap-1.5"><span className="size-3.5 rounded border-2 border-picked bg-picked-soft" />Selected</li>
      <li className="flex items-center gap-1.5"><span className="size-3.5 rounded border border-locked bg-locked" />Locked</li>
    </ul>
  );
}

export function QuestionGrid({
  qs, index, stateOf, onPick,
}: { qs: PaperQuestion[]; index: number; stateOf: (id: string) => QState; onPick: (i: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {qs.map((x, i) => {
        const s = stateOf(x.id);
        return (
          <button key={x.id} type="button" onClick={() => onPick(i)} aria-current={i === index ? 'step' : undefined}
                  aria-label={`Question ${i + 1}, ${s === 'none' ? 'not answered' : s}`}
                  className={`relative flex h-11 items-center justify-center rounded-lg border-2 text-sm font-bold transition-all duration-200 ${TILE[s]} ${i === index ? 'ring-2 ring-brand ring-offset-2' : ''}`}>
            {i + 1}
            {s === 'locked' && <span className="absolute right-0.5 top-0.5 opacity-80"><LockIcon size={9} /></span>}
          </button>
        );
      })}
    </div>
  );
}

export function SegmentBar({ qs, index, stateOf }: { qs: PaperQuestion[]; index: number; stateOf: (id: string) => QState }) {
  const color: Record<QState, string> = { none: 'bg-[#d9d7e6]', selected: 'bg-picked', locked: 'bg-locked' };
  return (
    <div aria-hidden className="flex gap-0.5">
      {qs.map((x, i) => (
        <span key={x.id} className={`h-1.5 flex-1 rounded-full ${color[stateOf(x.id)]} ${i === index ? 'outline outline-2 outline-offset-1 outline-brand' : ''}`} />
      ))}
    </div>
  );
}
