import { LockIcon } from '@/features/player/QuestionNav';
import { LETTERS } from './types';

export type OptionTone = 'plain' | 'picked' | 'locked' | 'correct' | 'wrong' | 'dim' | 'blank';

// Picked (blue) and locked (purple, with a lock) follow the normal quiz; the rest uses the navy room colours.
const TONE: Record<OptionTone, { box: string; badge: string }> = {
  plain: { box: 'border-[#2a4257] bg-[#1b2d3e] text-white', badge: 'bg-[#2a4a63] text-[#f4a98a]' },
  picked: { box: 'border-[#1d4ed8] bg-[#1e3a8a]/45 text-white', badge: 'bg-[#1d4ed8] text-white' },
  locked: { box: 'border-[#5b21b6] bg-[#5b21b6] text-white', badge: 'bg-black/25 text-white' },
  correct: { box: 'border-[#4ade80] bg-[#1d3a2a] text-white', badge: 'bg-[#4aa35d] text-white' },
  wrong: { box: 'border-[#f87171] bg-[#4a1f2a] text-white', badge: 'bg-[#dc2626] text-white' },
  dim: { box: 'border-[#2a4257] bg-[#1b2d3e] text-white opacity-60', badge: 'bg-[#2a4a63] text-[#f4a98a]' },
  blank: { box: 'border-[#2a4257] bg-[#1b2d3e] text-transparent opacity-50', badge: 'bg-[#2a4a63] text-[#f4a98a]' },
};

/** One answer box. Same shape as in the normal quiz: letter tile on the left, text grows with its content. */
export function OptionBox({ index, text, tone, onClick }: { index: number; text: string; tone: OptionTone; onClick?: () => void }) {
  const t = TONE[tone];
  const inner = (
    <>
      <span className={`flex w-10 shrink-0 items-center justify-center self-stretch font-bold ${t.badge}`}>{LETTERS[index]}</span>
      <span className="min-w-0 flex-1 break-words px-3 py-3 text-left text-[15px] lg:px-4 lg:text-[17px]">{tone === 'blank' ? '' : text}</span>
      {tone === 'locked' && <span className="flex items-center pr-3.5"><LockIcon size={16} /></span>}
    </>
  );
  const cls = `flex min-h-[52px] w-full items-stretch lg:min-h-[64px] lg:text-[17px] overflow-hidden rounded-xl border-2 transition-all duration-200 ${t.box}`;
  return onClick
    ? <button type="button" onClick={onClick} className={`${cls} hover:border-[#f4a98a]/60`}>{inner}</button>
    : <div className={cls} aria-hidden={tone === 'blank' || undefined}>{inner}</div>;
}
