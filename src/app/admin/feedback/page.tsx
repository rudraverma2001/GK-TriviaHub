import { RichContent } from '@/components/rich/RichContent';
import { MarkFeedbackRead } from '@/features/admin/MarkFeedbackRead';
import type { RichNode } from '@/features/quizzes/types';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Feedback' };

type Row = { id: string; rating: number; comment: RichNode | null; created_at: string; read_at: string | null; user: { display_name: string } | null; quiz: { title: string } | null };

export default async function AdminFeedbackPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('feedback')
    .select('id, rating, comment, created_at, read_at, user:profiles(display_name), quiz:quizzes(title)')
    .order('created_at', { ascending: false }).limit(200);
  const rows = (data ?? []) as unknown as Row[];
  const unread = rows.filter((r) => !r.read_at).map((r) => r.id);

  return (
    <div className="flex flex-col gap-5">
      <MarkFeedbackRead ids={unread} />
      <div>
        <h1 className="font-display text-3xl font-bold sm:text-[32px]">Feedback</h1>
        <p className="mt-1 text-muted">What learners sent from the Feedback page. New ones are marked until you open this page.</p>
      </div>
      {error && <p role="alert" className="rounded-xl bg-[#fde2e4] p-3 text-sm text-danger">{error.message}</p>}
      {rows.length === 0 && !error && <p className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">No feedback yet.</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span role="img" aria-label={`${r.rating} out of 5 stars`} className="text-lg tracking-wide text-[#b45309]">{'★'.repeat(r.rating)}<span className="text-[#cfcde0]">{'★'.repeat(5 - r.rating)}</span></span>
              {!r.read_at && <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">NEW</span>}
              <span className="text-sm text-muted">{r.user?.display_name || 'A learner'} · {r.quiz ? r.quiz.title : 'General'} · {formatDate(r.created_at)}</span>
            </div>
            {r.comment ? <RichContent doc={r.comment} /> : <p className="text-sm italic text-muted">No comment, just the rating.</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
