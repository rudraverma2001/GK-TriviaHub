import { CHECKPOINTS, formatPoints } from './types';

/** The points ladder: question 10 at the top, question 1 at the bottom. `dark` is for the contestant's stage. */
export function Ladder({ points, current, cleared, dark = false }: { points: number[]; current: number; cleared: number; dark?: boolean }) {
  const rows = points.map((p, i) => ({ n: i + 1, p })).reverse();
  return (
    <ol aria-label="Points ladder" className={`flex flex-col gap-0.5 rounded-2xl border p-2.5 text-[13px] ${dark ? 'border-[#4a2f78] bg-[#2b1a47]' : 'border-line bg-white'}`}>
      {rows.map(({ n, p }) => {
        const isNow = n === current;
        const done = n <= cleared;
        const tone = isNow
          ? (dark ? 'bg-[#bef264] font-semibold text-[#1d1030]' : 'bg-brand text-white font-semibold')
          : done ? (dark ? 'text-[#8a6bb5]' : 'text-muted') : (dark ? 'text-[#d9c9f0]' : 'text-ink');
        const flag = (CHECKPOINTS as readonly number[]).includes(n);
        return (
          <li key={n} aria-current={isNow ? 'step' : undefined} className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${tone}`}>
            <span>{n}{flag && <span aria-label="checkpoint" className={isNow ? '' : dark ? 'text-[#bef264]' : 'text-brand'}> ⚑</span>}</span>
            <span className="tabular-nums">{done && !isNow ? '✓ ' : ''}{formatPoints(p)}</span>
          </li>
        );
      })}
    </ol>
  );
}
