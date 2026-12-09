const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = new Intl.DateTimeFormat('en-US', {
  day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Asia/Kolkata',
});

/** 9 Dec 2026. Always includes the year, always India time. */
export function formatDate(value: string | Date): string {
  const p = Object.fromEntries(parts.formatToParts(new Date(value)).map((x) => [x.type, x.value]));
  return `${p.day} ${MONTHS[Number(p.month) - 1]} ${p.year}`;
}

/** Marks with up to two decimals and no trailing zeros: 2, 0.5, 1.25 */
export function formatMarks(n: number | string | null | undefined): string {
  return String(Math.round(Number(n ?? 0) * 100) / 100);
}

/** 65000 -> 1:05, 3725000 -> 1:02:05 */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] ?? '?') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}
