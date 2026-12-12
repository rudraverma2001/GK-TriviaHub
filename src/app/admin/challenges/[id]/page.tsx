import { difficultyLabel } from '@/lib/difficulty';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RichContent } from '@/components/rich/RichContent';
import { PROOF_BUCKET } from '@/features/challenges/proofs';
import { ResolveForm } from '@/features/challenges/ResolveForm';
import { DECISION, LETTERS, proposedLabel } from '@/features/challenges/types';
import type { RichNode } from '@/features/quizzes/types';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Challenge' };

type Usage = { quiz_id: string; title: string; status: 'draft' | 'released' | 'archived'; attempts: number }[];

export default async function ChallengeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const { data: c } = await supabase.from('challenges')
    .select('id, status, proposed_answer, description, proof_link, admin_comment, created_at, quiz_id, question_id, user:profiles(display_name), quiz:quizzes(title), challenge_files(path, mime, size_bytes)')
    .eq('id', id).maybeSingle();
  if (!c) notFound();
  const user = c.user as unknown as { display_name: string } | null;
  const quiz = c.quiz as unknown as { title: string } | null;
  const files = (c.challenge_files ?? []) as { path: string; mime: string; size_bytes: number }[];

  const [q, key, others, usage, pos, urls] = await Promise.all([
    supabase.from('questions').select('body, body_text, type, options, difficulty, category:categories(name)').eq('id', c.question_id).single(),
    supabase.from('question_answers').select('correct_option, accepted_answers').eq('question_id', c.question_id).single(),
    supabase.from('challenges').select('id, proposed_answer, user:profiles(display_name)').eq('question_id', c.question_id).eq('status', 'open').neq('id', id),
    supabase.rpc('get_question_usage', { p_question_id: c.question_id }),
    supabase.from('quiz_questions').select('position').eq('quiz_id', c.quiz_id).eq('question_id', c.question_id).maybeSingle(),
    files.length ? supabase.storage.from(PROOF_BUCKET).createSignedUrls(files.map((f) => f.path), 600) : Promise.resolve({ data: [] as { signedUrl: string }[] }),
  ]);
  const question = q.data as unknown as { body: RichNode; body_text: string; type: 'mcq' | 'one_word'; options: string[] | null; difficulty: string; category: { name: string } | null } | null;
  if (!question) notFound();
  const answerKey = key.data;
  const used = (usage.data ?? []) as Usage;
  const rescoreCount = used.filter((u) => u.status !== 'draft').reduce((n, u) => n + u.attempts, 0);
  const otherList = (others.data ?? []) as unknown as { id: string; proposed_answer: string; user: { display_name: string } | null }[];
  const isMcq = question.type === 'mcq';
  const proposedIndex = Number(c.proposed_answer);
  const name = user?.display_name || 'A learner';

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/challenges" className="w-fit text-sm font-semibold text-brand hover:underline">← Challenges</Link>

      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5">{difficultyLabel(question.difficulty)}</span>
          {question.category && <span className="rounded-full bg-[#e0e7ff] px-2.5 py-0.5 text-brand-dark">{question.category.name}</span>}
          {c.status !== 'open' && <span className={`rounded-full px-2.5 py-0.5 ${DECISION[c.status as 'accepted' | 'rejected'].chip}`}>{DECISION[c.status as 'accepted' | 'rejected'].label}</span>}
        </div>
        <RichContent doc={question.body} className="font-display text-xl font-semibold" />
        {isMcq ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {question.options?.map((o, i) => {
              const current = answerKey?.correct_option === i, proposed = proposedIndex === i;
              return (
                <li key={i} className={`flex items-start gap-2.5 rounded-lg border-2 p-2.5 text-sm ${current ? 'border-good bg-[#f0fdf4]' : proposed ? 'border-picked bg-picked-soft' : 'border-line'}`}>
                  <span className="flex size-6 flex-none items-center justify-center rounded-md bg-[#ecebf3] text-xs font-bold">{LETTERS[i]}</span>
                  <span className="min-w-0 flex-1 break-words">{o}</span>
                  {current && <span className="flex-none text-xs font-bold text-good">Current key</span>}
                  {proposed && <span className="flex-none text-xs font-bold text-picked">Proposed</span>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm">Current answers: <strong className="text-good">{(answerKey?.accepted_answers ?? []).join(' · ')}</strong></p>
        )}
        <p className="text-sm text-muted">
          Used in: {used.length === 0 ? 'no quiz' : used.map((u, i) => (
            <span key={u.quiz_id}>{i > 0 && ', '}<Link href={`/admin/quizzes/${u.quiz_id}`} className="font-semibold text-brand hover:underline">{u.title}</Link> ({u.status})</span>
          ))}
          {' · '}<Link href={`/admin/questions/${c.question_id}`} className="font-semibold text-brand hover:underline">Open in question bank</Link>
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
        <h2 className="font-display text-lg font-semibold">{name} says: {proposedLabel(question.type, c.proposed_answer, question.options)}</h2>
        <p className="text-sm text-muted">Sent {formatDate(c.created_at)} · {quiz?.title}{pos.data ? ` · Q${pos.data.position}` : ''}</p>
        <RichContent doc={c.description as RichNode} className="text-[15px] leading-relaxed" />
        <h3 className="mt-1 text-sm font-bold">Proof</h3>
        <ul className="flex flex-col gap-2 text-sm">
          {files.map((f, i) => {
            const url = urls.data?.[i]?.signedUrl;
            return (
              <li key={f.path} className="flex flex-col gap-2 rounded-lg border border-line p-2.5">
                {url ? (
                  <>
                    {f.mime.startsWith('image/') && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={url} alt={`Proof ${i + 1}`} className="max-h-80 max-w-full self-start rounded-lg border border-line object-contain" />
                    )}
                    <a href={url} target="_blank" rel="noopener noreferrer" className="w-fit font-semibold text-brand hover:underline">
                      {f.mime === 'application/pdf' ? 'Open PDF' : 'Open picture'} · {Math.max(1, Math.round(f.size_bytes / 1024))} KB
                    </a>
                  </>
                ) : <span className="text-danger">This file could not be loaded.</span>}
              </li>
            );
          })}
          {c.proof_link && (
            <li className="flex flex-col gap-1 rounded-lg border border-line p-2.5">
              <a href={c.proof_link} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-semibold text-brand hover:underline">{c.proof_link}</a>
              <span className="text-xs text-muted">The link opens in a new tab. Check it before you trust it, it was added by a learner.</span>
            </li>
          )}
          {files.length === 0 && !c.proof_link && <li className="text-muted">No proof attached.</li>}
        </ul>
      </section>

      {c.status === 'open' ? (
        <>
          {otherList.length > 0 && (
            <section className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-5">
              <h2 className="font-display text-lg font-semibold">Other open challenges on this question ({otherList.length})</h2>
              <ul className="flex flex-col gap-1.5 text-sm">
                {otherList.map((o) => (
                  <li key={o.id}><Link href={`/admin/challenges/${o.id}`} className="font-semibold text-brand hover:underline">{o.user?.display_name || 'A learner'}</Link> proposes {proposedLabel(question.type, o.proposed_answer, question.options)}</li>
                ))}
              </ul>
              <p className="text-sm text-muted">Resolving this one as accepted also lets you close the others the same way.</p>
            </section>
          )}
          <ResolveForm challengeId={c.id} type={question.type} options={question.options} proposed={c.proposed_answer}
                       currentOption={answerKey?.correct_option ?? null} currentAccepted={answerKey?.accepted_answers ?? []}
                       otherOpen={otherList.length} rescoreCount={rescoreCount} />
        </>
      ) : (
        <p className="rounded-xl border border-line bg-white p-4 text-sm">
          Decided.{c.admin_comment && <> Your note to the learner: &ldquo;{c.admin_comment}&rdquo;.</>} This challenge and its proof are deleted 24 hours after the decision.
        </p>
      )}
    </div>
  );
}
