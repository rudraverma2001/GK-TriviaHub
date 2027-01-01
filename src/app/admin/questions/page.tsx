import { DIFFICULTIES, difficultyChip, difficultyLabel } from '@/lib/difficulty';
import Link from 'next/link';
import { AddToQuizButton } from '@/features/questions/AddToQuizButton';
import { DeleteQuestionButton } from '@/features/questions/DeleteQuestionButton';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Question bank' };

const PAGE = 20;
const TABS: readonly (readonly [string, string])[] = [['all', 'All'], ...DIFFICULTIES.map((d) => [d.value, d.label] as const), ['draft', 'Drafts']];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const uuid = (v: string) => (/^[0-9a-f-]{36}$/i.test(v) ? v : '');

type Row = {
  id: string; type: 'mcq' | 'one_word'; body_text: string; difficulty: string; status: string; image_path: string | null; updated_at: string;
  category: { name: string } | null; question_tags: { tags: { name: string } | null }[]; quiz_questions: { count: number }[];
};

export default async function QuestionBankPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === one(sp.tab)) ? one(sp.tab) : 'all';
  const q = one(sp.q).trim().slice(0, 100);
  const cat = uuid(one(sp.cat)), tag = uuid(one(sp.tag));
  const type = ['mcq', 'one_word'].includes(one(sp.type)) ? one(sp.type) : '';
  const page = Math.max(1, parseInt(one(sp.page)) || 1);

  const supabase = await createClient();
  // Pick mode: opened from a draft quiz's "Add from question bank". Normal bank visits have no pickFor.
  let pick: { id: string; title: string; ids: Set<string>; backHref: string; noun: string } | null = null;
  const pickId = uuid(one(sp.pickFor));
  if (pickId) {
    const [qz, inQuiz] = await Promise.all([
      supabase.from('quizzes').select('id, title, status, kind').eq('id', pickId).maybeSingle(),
      supabase.from('quiz_questions').select('question_id').eq('quiz_id', pickId),
    ]);
    if (qz.data?.status === 'draft') pick = { id: qz.data.id, title: qz.data.title, ids: new Set((inQuiz.data ?? []).map((r) => r.question_id as string)),
      backHref: qz.data.kind === 'live_set' ? `/admin/live/sets/${qz.data.id}` : `/admin/quizzes/${qz.data.id}`, noun: qz.data.kind === 'live_set' ? 'set' : 'quiz' };
  }
  let query = supabase.from('questions')
    .select(`id, type, body_text, difficulty, status, image_path, updated_at, category:categories(name),
             question_tags(tags(name)), quiz_questions(count)${tag ? ', tag_filter:question_tags!inner(tag_id)' : ''}`, { count: 'exact' })
    .eq('in_bank', true).order('updated_at', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  // Drafts live only under their own tab: All and the difficulty tabs list finished questions.
  if (tab === 'draft') query = query.eq('status', 'draft'); else { query = query.eq('status', 'saved'); if (tab !== 'all') query = query.eq('difficulty', tab); }
  if (q) query = query.ilike('body_text', `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (cat) query = query.eq('category_id', cat);
  if (type) query = query.eq('type', type);
  if (tag) query = query.eq('tag_filter.tag_id', tag);

  const [res, cats, tags, draftCount] = await Promise.all([
    query,
    supabase.from('categories').select('id, name').order('name'),
    supabase.from('tags').select('id, name').order('name'),
    supabase.from('questions').select('id', { count: 'exact', head: true }).eq('in_bank', true).eq('status', 'draft'),
  ]);
  const drafts = draftCount.count ?? 0;
  const rows = (res.data ?? []) as unknown as Row[];
  const total = res.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    const cur: Record<string, string> = { tab, q, cat, tag, type, page: String(page), pickFor: pick?.id ?? '', ...over };
    for (const [k, v] of Object.entries(cur)) if (v && !(k === 'tab' && v === 'all') && !(k === 'page' && v === '1')) p.set(k, v);
    const s = p.toString();
    return `/admin/questions${s ? `?${s}` : ''}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-[32px]">Question bank</h1>
          <p className="text-sm text-muted">
            {total} {tab === 'draft' ? 'draft' : 'question'}{total === 1 ? '' : 's'}
            {tab !== 'draft' && drafts > 0 && <> · <Link href={href({ tab: 'draft', page: '1' })} className="font-semibold text-brand hover:underline">{drafts} draft{drafts === 1 ? '' : 's'} not counted</Link></>}
          </p>
        </div>
        {pick
          ? <Link href={pick.backHref} className="inline-flex h-11 items-center rounded-[10px] bg-brand px-6 text-[15px] font-bold text-white hover:bg-brand-dark">Done ({pick.ids.size} in {pick.noun})</Link>
          : <Link href="/admin/questions/new" className="inline-flex h-11 items-center rounded-[10px] bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-dark">+ New question</Link>}
      </div>
      {pick && (
        <p className="rounded-xl border border-[#c7d2fe] bg-[#eef2ff] p-3 text-sm">
          Adding to <strong className="break-words">{pick.title}</strong>. Press <strong>Add</strong> on each question you want, then <strong>Done</strong> to go back to the {pick.noun}.
          {' '}<span className="text-muted">Only finished questions can be added.</span>
        </p>
      )}

      <nav aria-label="Difficulty" className="flex flex-wrap gap-2">
        {TABS.map(([k, t]) => (
          <Link key={k} href={href({ tab: k, page: '1' })} aria-current={tab === k ? 'page' : undefined}
                className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${tab === k ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white'}`}>{t}</Link>
        ))}
      </nav>

      <form method="get" action="/admin/questions" className="grid gap-3 rounded-2xl border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto]">
        {tab !== 'all' && <input type="hidden" name="tab" value={tab} />}
        {pick && <input type="hidden" name="pickFor" value={pick.id} />}
        <input name="q" defaultValue={q} placeholder="Search question text" aria-label="Search question text" className="h-10 rounded-[10px] border border-line-strong px-3 text-sm" />
        <select name="cat" defaultValue={cat} aria-label="Category" className="h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm">
          <option value="">All categories</option>{(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="tag" defaultValue={tag} aria-label="Tag" className="h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm">
          <option value="">All tags</option>{(tags.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select name="type" defaultValue={type} aria-label="Type" className="h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm">
          <option value="">All types</option><option value="mcq">Multiple choice</option><option value="one_word">One word</option>
        </select>
        <div className="flex gap-2">
          <button className="h-10 flex-1 rounded-[10px] bg-ink px-4 text-sm font-semibold text-white">Apply</button>
          {(q || cat || tag || type) && <Link href={href({ q: '', cat: '', tag: '', type: '', page: '1' })} className="inline-flex h-10 items-center px-2 text-sm font-semibold text-brand">Clear</Link>}
        </div>
      </form>

      {res.error && <p role="alert" className="rounded-xl bg-[#fde2e4] p-3 text-sm text-danger">{res.error.message}</p>}
      {rows.length === 0 && !res.error && (
        <div className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">
          No questions match. <Link href="/admin/questions/new" className="font-semibold text-brand">Add one</Link>.
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const used = r.quiz_questions?.[0]?.count ?? 0;
          const tagNames = r.question_tags.map((t) => t.tags?.name).filter(Boolean) as string[];
          return (
            <li key={r.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{r.body_text || (r.image_path ? '(Picture question)' : '(No text yet)')}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                <span className={`rounded-full px-2.5 py-0.5 ${difficultyChip(r.difficulty)}`}>{difficultyLabel(r.difficulty)}</span>
                <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5">{r.type === 'mcq' ? 'Multiple choice' : 'One word'}</span>
                {r.status === 'draft' && <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[#92400e]">Draft</span>}
                {r.category && <span className="rounded-full bg-[#e0e7ff] px-2.5 py-0.5 text-brand-dark">{r.category.name}</span>}
                {tagNames.map((n) => <span key={n} className="rounded-full border border-line-strong px-2.5 py-0.5 font-medium">#{n}</span>)}
                <span className="text-muted font-medium">{used === 0 ? 'Not used in a quiz' : `Used in ${used} quiz${used === 1 ? '' : 'zes'}`} · updated {formatDate(r.updated_at)}</span>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {pick ? (
                  r.status === 'saved'
                    ? <AddToQuizButton quizId={pick.id} questionId={r.id} added={pick.ids.has(r.id)} />
                    : <span className="inline-flex h-9 items-center text-sm text-muted">Draft: finish it first to add it</span>
                ) : (
                  <>
                    <Link prefetch={false} href={`/admin/questions/${r.id}`} className="inline-flex h-9 items-center rounded-lg border border-line-strong px-4 text-sm font-semibold hover:bg-cream">Edit</Link>
                    <DeleteQuestionButton id={r.id} used={used} />
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm font-semibold">
          {page > 1 ? <Link href={href({ page: String(page - 1) })} className="rounded-lg border border-line-strong bg-white px-4 py-2">← Previous</Link> : <span />}
          <span className="text-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={href({ page: String(page + 1) })} className="rounded-lg border border-line-strong bg-white px-4 py-2">Next →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
