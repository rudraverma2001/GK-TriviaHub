import Link from 'next/link';
import { after } from 'next/server';
import { cleanupOrphans } from '@/features/questions/images';
import { QuizStatusActions } from '@/features/quizzes/QuizStatusActions';
import type { QuizStatus } from '@/features/quizzes/builder/model';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Quizzes' };

const TABS: { key: QuizStatus; label: string }[] = [
  { key: 'draft', label: 'Drafts' }, { key: 'released', label: 'Released' }, { key: 'archived', label: 'Archived' },
];
type Row = {
  id: string; title: string; status: QuizStatus; duration_minutes: number; created_at: string; released_at: string | null;
  collection: { name: string } | null; quiz_questions: { count: number }[];
};

export default async function QuizzesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const active = TABS.find((t) => t.key === tab)?.key ?? 'released';
  const supabase = await createClient();
  after(() => cleanupOrphans(supabase)); // forgotten "only in this quiz" questions and their pictures: tidied after the page is sent, so it never slows the page

  const [rows, counts] = await Promise.all([
    supabase.from('quizzes').select('id, title, status, duration_minutes, created_at, released_at, collection:collections(name), quiz_questions(count)')
      .eq('kind', 'quiz').eq('status', active).order(active === 'draft' ? 'created_at' : 'released_at', { ascending: false, nullsFirst: false }),
    supabase.from('quizzes').select('status').eq('kind', 'quiz'),
  ]);
  const list = (rows.data ?? []) as unknown as Row[];
  const insights = list.length
    ? await supabase.from('quiz_insights').select('quiz_id, submitted_attempts, guest_attempts').in('quiz_id', list.map((r) => r.id))
    : { data: [] };
  const stats = new Map((insights.data ?? []).map((s) => [s.quiz_id as string, s]));
  const countOf = (s: QuizStatus) => (counts.data ?? []).filter((r) => r.status === s).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold sm:text-[32px]">Quizzes</h1>
        <Link href="/admin/quizzes/new" className="inline-flex h-11 items-center rounded-[10px] bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-dark">+ New quiz</Link>
      </div>

      <nav aria-label="Quiz status" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/quizzes?tab=${t.key}`} aria-current={active === t.key ? 'page' : undefined}
                className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${active === t.key ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white'}`}>
            {t.label} <span className="opacity-70">{countOf(t.key)}</span>
          </Link>
        ))}
      </nav>

      {rows.error && <p role="alert" className="rounded-xl bg-[#fde2e4] p-3 text-sm text-danger">{rows.error.message}</p>}
      {list.length === 0 && !rows.error && (
        <div className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">
          No {active} quizzes. <Link href="/admin/quizzes/new" className="font-semibold text-brand">Create one</Link>.
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {list.map((r) => {
          const s = stats.get(r.id);
          const results = s?.submitted_attempts ?? 0;
          const questions = r.quiz_questions[0]?.count ?? 0;
          return (
            <li key={r.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
              <Link prefetch={false} href={`/admin/quizzes/${r.id}`} className="break-words font-display text-lg font-semibold text-ink hover:text-brand hover:underline">{r.title}</Link>
              <p className="text-sm text-muted">
                {questions} question{questions === 1 ? '' : 's'} · {r.duration_minutes} min
                {r.collection && ` · ${r.collection.name}`}
                {` · created ${formatDate(r.created_at)}`}{r.released_at && ` · released ${formatDate(r.released_at)}`}
                {r.status !== 'draft' && ` · ${results} result${results === 1 ? '' : 's'}${s?.guest_attempts ? `, ${s.guest_attempts} guest` : ''}`}
              </p>
              <div className="flex flex-wrap items-start gap-2">
                <Link prefetch={false} href={`/admin/quizzes/${r.id}`} className="inline-flex h-9 items-center rounded-lg border border-line-strong px-4 text-sm font-semibold hover:bg-cream">{r.status === 'draft' ? 'Edit' : 'Open'}</Link>
                <QuizStatusActions id={r.id} title={r.title} status={r.status} attempts={results} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
