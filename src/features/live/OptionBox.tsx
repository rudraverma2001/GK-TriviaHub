import { LETTERS } from './types';

export type OptionTone = 'plain' | 'picked' | 'locked' | 'correct' | 'wrong' | 'dim';

const TONE: Record<OptionTone, { box: string; badge: string }> = {
  plain: { box: 'border-[#4a2f78] bg-[#2b1a47] text-white', badge: 'bg-[#3b2560] text-[#bef264]' },
  picked: { box: 'border-[#bef264]/70 bg-[#3b2560] text-white', badge: 'bg-[#bef264] text-[#1d1030]' },
  locked: { box: 'border-[#bef264] bg-[#3b2560] text-white', badge: 'bg-[#bef264] text-[#1d1030]' },
  correct: { box: 'border-[#16a34a] bg-[#0f3a25] text-white', badge: 'bg-[#16a34a] text-white' },
  wrong: { box: 'border-[#dc2626] bg-[#4a1620] text-white', badge: 'bg-[#dc2626] text-white' },
  dim: { box: 'border-[#4a2f78]/60 bg-[#2b1a47]/60 text-[#a58cc9]', badge: 'bg-[#3b2560]/70 text-[#a58cc9]' },
};

/** One answer box. Same shape as in the normal quiz: letter tile on the left, text grows with its content. */
export function OptionBox({ index, text, tone, onClick, note }: { index: number; text: string; tone: OptionTone; onClick?: () => void; note?: string }) {
  const t = TONE[tone];
  const inner = (
    <>
      <span className={`flex w-10 shrink-0 items-center justify-center self-stretch font-bold ${t.badge}`}>{LETTERS[index]}</span>
      <span className="min-w-0 flex-1 break-words px-3 py-3 text-left text-[15px]">{text}</span>
      {note && <span className="self-center pr-3 text-xs font-semibold uppercase tracking-wide text-[#bef264]">{note}</span>}
    </>
  );
  const cls = `flex min-h-[52px] w-full items-stretch overflow-hidden rounded-xl border-2 transition-colors ${t.box}`;
  return onClick
    ? <button type="button" onClick={onClick} className={`${cls} hover:border-[#bef264]/60`}>{inner}</button>
    : <div className={cls}>{inner}</div>;
}
