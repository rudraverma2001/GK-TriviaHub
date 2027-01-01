import { CHECKPOINTS, formatPoints } from './types';

/** The points ladder: the last question at the top, question 1 at the bottom. `dark` is for the contestant's stage. */
export function Ladder({ points, current, cleared, dark = false }: { points: number[]; current: number; cleared: number; dark?: boolean }) {
  const rows = points.map((p, i) => ({ n: i + 1, p })).reverse();
  return (
    <ol aria-label="Points ladder" className={`flex flex-col gap-0.5 rounded-2xl border p-2.5 text-[13px] ${dark ? 'border-[#2a4257] bg-[#14202c]' : 'border-line bg-white'}`}>
      {rows.map(({ n, p }) => {
        const isNow = n === current;
        const done = n <= cleared;
        const tone = isNow
          ? (dark ? 'bg-[#f4a98a] font-semibold text-[#0f1923]' : 'bg-brand text-white font-semibold')
          : done ? (dark ? 'text-[#6f8599]' : 'text-muted') : (dark ? 'text-[#b6c6d4]' : 'text-ink');
        const flag = (CHECKPOINTS as readonly number[]).includes(n);
        return (
          <li key={n} aria-current={isNow ? 'step' : undefined} className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${tone}`}>
            <span>{n}{flag && <span aria-label="checkpoint" className={isNow ? '' : dark ? 'text-[#f4a98a]' : 'text-brand'}> ⚑</span>}</span>
            <span className="tabular-nums">{done && !isNow ? '✓ ' : ''}{formatPoints(p)}</span>
          </li>
        );
      })}
    </ol>
  );
}
