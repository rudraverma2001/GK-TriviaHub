import Link from 'next/link';
import { ClearResolvedButton } from '@/features/challenges/ClearResolvedButton';
import { DECISION, proposedLabel } from '@/features/challenges/types';
import { purgeResolvedChallenges } from '@/lib/admin/purge';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Challenges' };

type Row = {
  id: string; status: 'open' | 'accepted' | 'rejected'; proposed_answer: string; proof_link: string | null; created_at: string; resolved_at: string | null;
  quiz_id: string; question_id: string; user: { display_name: string } | null;
  question: { body_text: string; type: 'mcq' | 'one_word'; options: string[] | null } | null; quiz: { title: string } | null;
  challenge_files: { mime: string }[];
};

export default async function AdminChallengesPage({ searchParams }: { searchParams: Promise<{ tab?: string; done?: string }> }) {
  const { tab, done } = await searchParams;
  const active = tab === 'resolved' ? 'resolved' : 'open';
  const supabase = await createClient();
  await purgeResolvedChallenges(supabase, false); // tidy up anything past its 24 hours

  const { data, error } = await supabase.from('challenges')
    .select('id, status, proposed_answer, proof_link, created_at, resolved_at, quiz_id, question_id, user:profiles(display_name), question:questions(body_text, type, options), quiz:quizzes(title), challenge_files(mime)')
    .order(active === 'open' ? 'created_at' : 'resolved_at', { ascending: active === 'open' });
  const all = (data ?? []) as unknown as Row[];
  const open = all.filter((r) => r.status === 'open');
  const resolved = all.filter((r) => r.status !== 'open');
  const shown = active === 'open' ? open : resolved;

  const positions = new Map<string, number>();
  if (shown.length) {
    const { data: qq } = await supabase.from('quiz_questions').select('quiz_id, question_id, position').in('quiz_id', [...new Set(shown.map((r) => r.quiz_id))]);
    (qq ?? []).forEach((r) => positions.set(`${r.quiz_id}:${r.question_id}`, r.position));
  }

  const tabs = [{ key: 'open', label: 'Open', n: open.length }, { key: 'resolved', label: 'Resolved', n: resolved.length }];
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-bold sm:text-[32px]">Challenges</h1>
        <p className="mt-1 text-muted">Learners who think an answer key is wrong send a challenge with proof. Decide each one: change the answer or reject it.</p>
      </div>
      {done && <p role="status" className="rounded-xl bg-[#dcfce7] p-3 text-sm font-medium text-good">Challenge resolved.{Number(done) > 0 && ` ${done} stored result${done === '1' ? '' : 's'} rescored.`}</p>}

      <nav aria-label="Challenge status" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.key} href={`/admin/challenges?tab=${t.key}`} aria-current={active === t.key ? 'page' : undefined}
                className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${active === t.key ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white'}`}>{t.label} <span className="opacity-70">{t.n}</span></Link>
        ))}
      </nav>

      {error && <p role="alert" className="rounded-xl bg-[#fde2e4] p-3 text-sm text-danger">{error.message}</p>}
      {shown.length === 0 && !error && <p className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">{active === 'open' ? 'No open challenges.' : 'Nothing resolved right now.'}</p>}

      <ul className="flex flex-col gap-3">
        {shown.map((r) => {
          const pos = positions.get(`${r.quiz_id}:${r.question_id}`);
          const kinds: string[] = [...new Set(r.challenge_files.map((f) => (f.mime === 'application/pdf' ? 'PDF' : 'Image')))];
          if (r.proof_link) kinds.push('Link');
          return (
            <li key={r.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4">
              <p className="whitespace-pre-wrap break-words font-display text-lg font-semibold">{r.question?.body_text}</p>
              <p className="text-sm text-muted">
                {r.quiz?.title}{pos ? ` · Q${pos}` : ''} · by {r.user?.display_name || 'a learner'} · sent {formatDate(r.created_at)}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-muted">Proposed answer</span>
                <span className="break-words rounded-lg bg-[#ecebf3] px-2.5 py-1 font-semibold">{r.question ? proposedLabel(r.question.type, r.proposed_answer, r.question.options) : r.proposed_answer}</span>
                {kinds.map((k) => <span key={k} className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-semibold">{k}</span>)}
                {r.status !== 'open' && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${DECISION[r.status].chip}`}>{DECISION[r.status].label}</span>}
              </div>
              <Link prefetch={false} href={`/admin/challenges/${r.id}`} className="mt-1 inline-flex h-9 w-fit items-center rounded-lg border border-line-strong px-4 text-sm font-semibold hover:bg-cream">{r.status === 'open' ? 'Review' : 'View'}</Link>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-2 border-t border-line pt-4 text-sm text-muted">
        <p>Resolved challenges and their proof files are removed automatically 24 hours after you decide. The learner keeps a short notice of your decision.</p>
        {resolved.length > 0 && <ClearResolvedButton count={resolved.length} />}
      </div>
    </div>
  );
}
