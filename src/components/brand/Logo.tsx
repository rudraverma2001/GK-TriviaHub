/** The site logo: four answer boxes with one picked, on a gold tile. One place to change it for the whole site. */
export function LogoMark({ size = 34, tone = 'gold', className = '' }: { size?: number; tone?: 'gold' | 'night'; className?: string }) {
  const tile = tone === 'gold' ? 'bg-gold' : 'bg-night';
  const ink = tone === 'gold' ? '#16152b' : '#fcd34d';
  return (
    <span aria-hidden className={`flex flex-none items-center justify-center ${tile} ${className}`}
          style={{ width: size, height: size, borderRadius: Math.round(size * 0.29) }}>
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.65)} height={Math.round(size * 0.65)}>
        <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" fill="none" stroke={ink} strokeWidth="2" />
        <rect x="13" y="3.5" width="7.5" height="7.5" rx="2" fill={ink} />
        <rect x="3.5" y="13" width="7.5" height="7.5" rx="2" fill="none" stroke={ink} strokeWidth="2" />
        <rect x="13" y="13" width="7.5" height="7.5" rx="2" fill="none" stroke={ink} strokeWidth="2" />
      </svg>
    </span>
  );
}
