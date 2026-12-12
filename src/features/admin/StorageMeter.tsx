import { DB_LIMIT_BYTES, FILES_LIMIT_BYTES, WARN_RED, WARN_YELLOW } from '@/lib/limits';

export type Usage = { db_bytes: number; files_bytes: number; files_count: number };

const size = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function Bar({ label, used, limit, note }: { label: string; used: number; limit: number; note: string }) {
  const share = used / limit;
  const tone = share >= WARN_RED ? { bar: 'bg-danger', text: 'text-danger', word: 'Almost full' } : share >= WARN_YELLOW ? { bar: 'bg-[#d97706]', text: 'text-[#92400e]', word: 'Getting full' } : { bar: 'bg-good', text: 'text-good', word: 'Plenty of room' };
  const pct = Math.min(100, share * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-semibold">{label}</span>
        <span className="text-sm text-muted">{size(used)} of {size(limit)} · {share < 0.01 ? 'under 1' : Math.round(share * 100)}%</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-[#ecebf3]" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${Math.max(pct, 1)}%` }} />
      </div>
      <p className="text-xs text-muted"><span className={`font-semibold ${tone.text}`}>{tone.word}.</span> {note}</p>
    </div>
  );
}

/** How much of the free Supabase space is in use. */
export function StorageMeter({ usage }: { usage: Usage }) {
  const worst = Math.max(usage.db_bytes / DB_LIMIT_BYTES, usage.files_bytes / FILES_LIMIT_BYTES);
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:p-5" aria-labelledby="storage-h">
      <div>
        <h2 id="storage-h" className="font-display text-xl font-semibold">Storage used</h2>
        <p className="text-sm text-muted">The free Supabase plan has a fixed amount of space. This shows how much of it is taken.</p>
      </div>
      {worst >= WARN_YELLOW && (
        <p role="alert" className="rounded-xl border border-[#f3d88a] bg-note p-3 text-sm">
          Space is running low. Old data can be cleaned up, or the plan upgraded. Pictures are already shrunk when they are uploaded.
        </p>
      )}
      <Bar label="Database (questions, quizzes, results)" used={usage.db_bytes} limit={DB_LIMIT_BYTES} note="Counted the same way Supabase counts it, so it should match the Usage page in Supabase." />
      <Bar label={`Files (${usage.files_count} picture${usage.files_count === 1 ? '' : 's'} and proof${usage.files_count === 1 ? '' : 's'})`} used={usage.files_bytes} limit={FILES_LIMIT_BYTES} note="Question pictures, plus challenge proofs until they are deleted." />
    </section>
  );
}
