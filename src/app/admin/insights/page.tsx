import { difficultyLabel } from '@/lib/difficulty';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/format';
import { StorageMeter, type Usage } from '@/features/admin/StorageMeter';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Insights' };

type Insights = {
  totals: { learners: number; released_quizzes: number; signed_in_attempts: number; guest_attempts: number; avg_rating: number | null; feedback_count: number };
  quizzes: { id: string; title: string; status: string; created_at: string; signed_in_attempts: number; guest_attempts: number; avg_percent: number | null; avg_rating: number | null; feedback_count: number }[];
  questions: { id: string; body_text: string; difficulty: string; answered: number; correct: number; percent_correct: number; thumbs_up: number; thumbs_down: number }[];
};

const dash = (v: number | null | undefined, suffix = '') => (v === null || v === undefined ? '–' : `${v}${suffix}`);

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="font-display text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

export default async function InsightsPage() {
  const supabase = await createClient();
  const [{ data, error }, usageRes] = await Promise.all([supabase.rpc('get_insights'), supabase.rpc('get_storage_usage')]);
  if (error || !data) return <p role="alert" className="rounded-xl bg-[#fde2e4] p-3 text-sm text-danger">{error?.message ?? 'Could not load insights.'}</p>;
  const { totals, questions } = data as Insights;
  // Drafts have no attempts or ratings yet, so they stay out of this page.
  const quizzes = (data as Insights).quizzes.filter((q) => q.status !== 'draft');
  const hardest = questions.slice(0, 10);
  const easiest = [...questions].reverse().filter((q) => !hardest.includes(q)).slice(0, 5);

  const th = 'px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-muted';
  const td = 'px-3 py-2.5 align-top';
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold sm:text-[32px]">Insights</h1>
        <p className="mt-1 text-muted">How your quizzes and questions are doing. Guests are counted in attempts only, nothing else is stored for them.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Learners signed up" value={totals.learners} />
        <Stat label="Released quizzes" value={totals.released_quizzes} />
        <Stat label="Attempts (signed in)" value={totals.signed_in_attempts} />
        <Stat label="Attempts (guests)" value={totals.guest_attempts} />
        <Stat label={`Average rating (${totals.feedback_count})`} value={dash(totals.avg_rating, ' / 5')} />
      </div>

      {usageRes.data ? <StorageMeter usage={usageRes.data as Usage} /> : (
        <p className="rounded-xl bg-[#fde2e4] p-3 text-sm text-danger">Could not read the storage used. Run the latest SQL file, then reload.</p>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-xl font-semibold">Quizzes</h2>
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-line"><th className={th}>Quiz</th><th className={th}>Signed in</th><th className={th}>Guests</th><th className={th}>Average score</th><th className={th}>Rating</th></tr></thead>
            <tbody>
              {quizzes.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">No quizzes yet.</td></tr>}
              {quizzes.map((q) => (
                <tr key={q.id} className="border-b border-line last:border-0">
                  <td className={td}>
                    <Link prefetch={false} href={`/admin/quizzes/${q.id}`} className="break-words font-semibold text-brand hover:underline">{q.title}</Link>
                    <p className="text-xs text-muted">{q.status === 'released' ? 'Released' : 'Archived'} · created {formatDate(q.created_at)}</p>
                  </td>
                  <td className={td}>{q.signed_in_attempts}</td>
                  <td className={td}>{q.guest_attempts}</td>
                  <td className={td}>{dash(q.avg_percent, '%')}</td>
                  <td className={td}>{q.feedback_count ? `${q.avg_rating} / 5 (${q.feedback_count})` : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <QuestionTable title="Hardest questions" note="Lowest share of correct answers among signed-in learners. These may be too hard, or have a wrong key." rows={hardest} th={th} td={td} />
      {easiest.length > 0 && <QuestionTable title="Easiest questions" note="Highest share of correct answers." rows={easiest} th={th} td={td} />}
    </div>
  );
}

function QuestionTable({ title, note, rows, th, td }: { title: string; note: string; rows: Insights['questions']; th: string; td: string }) {
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <p className="text-sm text-muted">{note}</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="border-b border-line"><th className={th}>Question</th><th className={th}>Correct</th><th className={th}>Answered</th><th className={th}>Thumbs</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-muted">Nothing to show until learners submit quizzes.</td></tr>}
            {rows.map((q) => (
              <tr key={q.id} className="border-b border-line last:border-0">
                <td className={td}>
                  <Link prefetch={false} href={`/admin/questions/${q.id}`} className="whitespace-pre-wrap break-words font-semibold text-brand hover:underline">{q.body_text}</Link>
                  <p className="text-xs text-muted">{difficultyLabel(q.difficulty)}</p>
                </td>
                <td className={td}>{q.percent_correct}%</td>
                <td className={td}>{q.answered}</td>
                <td className={td}>👍 {q.thumbs_up} · 👎 {q.thumbs_down}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
