/** Circle that empties as time runs out, with the seconds left in the middle. */
export function TimerRing({ remainingMs, limitMs, size = 62 }: { remainingMs: number; limitMs: number; size?: number }) {
  const stroke = Math.round(size / 10);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = Math.max(0, Math.min(1, remainingMs / limitMs));
  const seconds = Math.ceil(remainingMs / 1000);
  const colour = seconds <= 5 ? '#f87171' : seconds <= 10 ? '#fbbf24' : '#bef264';
  return (
    <div role="timer" aria-label={`${seconds} seconds left`} className="relative mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#3b2560" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colour} strokeWidth={stroke} strokeLinecap="round"
                strokeDasharray={c} strokeDashoffset={c * (1 - share)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-xl font-bold tabular-nums">{seconds}</span>
    </div>
  );
}
