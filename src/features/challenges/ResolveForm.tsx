'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LETTERS } from './types';

type Props = {
  challengeId: string; type: 'mcq' | 'one_word'; options: string[] | null; proposed: string;
  currentOption: number | null; currentAccepted: string[]; otherOpen: number; rescoreCount: number;
};
const MAX_COMMENT = 140;

/** The admin's decision: accept (and set the new answer) or reject, with a one-line note for the learner. */
export function ResolveForm({ challengeId, type, options, proposed, currentOption, currentAccepted, otherOpen, rescoreCount }: Props) {
  const router = useRouter();
  const [decision, setDecision] = useState<'accepted' | 'rejected'>('accepted');
  const [option, setOption] = useState(type === 'mcq' && /^[0-3]$/.test(proposed) ? Number(proposed) : (currentOption ?? 0));
  const [accepted, setAccepted] = useState<string[]>(() => [proposed, ...currentAccepted.filter((a) => a.toLowerCase() !== proposed.toLowerCase())]);
  const [comment, setComment] = useState('');
  const [closeOthers, setCloseOthers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    const list = accepted.map((a) => a.trim()).filter(Boolean);
    if (decision === 'accepted' && type === 'one_word' && list.length === 0) { setError('Add the new correct answer.'); return; }
    setBusy(true); setError('');
    const { data, error: err } = await createClient().rpc('resolve_challenge', {
      p_challenge_id: challengeId, p_decision: decision,
      p_new_correct_option: decision === 'accepted' && type === 'mcq' ? option : null,
      p_new_accepted: decision === 'accepted' && type === 'one_word' ? list : null,
      p_comment: comment.trim() || null, p_close_others: closeOthers,
    });
    if (err) { setBusy(false); setError(err.message); return; }
    router.push(`/admin/challenges?done=${(data as { rescored: number }).rescored}`);
    router.refresh();
  }

  const choice = (value: typeof decision, title: string, text: string) => (
    <button type="button" role="radio" aria-checked={decision === value} onClick={() => setDecision(value)}
            className={`flex flex-1 flex-col gap-0.5 rounded-xl border-2 p-3.5 text-left ${decision === value ? 'border-brand bg-[#eef0ff]' : 'border-line bg-white'}`}>
      <span className="font-semibold">{title}</span><span className="text-sm text-muted">{text}</span>
    </button>
  );

  return (
    <section aria-labelledby="decision" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
      <h2 id="decision" className="font-display text-lg font-semibold">Your decision</h2>
      <div role="radiogroup" aria-label="Decision" className="flex flex-col gap-3 sm:flex-row">
        {choice('accepted', 'Accept', 'and change the answer')}
        {choice('rejected', 'Reject', 'the challenge')}
      </div>

      {decision === 'accepted' && (
        <div className="flex flex-col gap-2">
          {type === 'mcq' ? (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">New correct answer
              <select value={option} onChange={(e) => setOption(Number(e.target.value))} className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px] font-normal">
                {options?.map((o, i) => <option key={i} value={i}>{LETTERS[i]} · {o}{i === currentOption ? ' (current)' : ''}</option>)}
              </select>
            </label>
          ) : (
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold">Accepted answers after the change <span className="font-normal text-muted">(the first one is shown to learners)</span></legend>
              {accepted.map((a, i) => (
                <div key={i} className="flex gap-2">
                  <input value={a} maxLength={200} aria-label={i === 0 ? 'Correct answer' : `Other accepted answer ${i}`} onChange={(e) => setAccepted(accepted.map((x, j) => (j === i ? e.target.value : x)))}
                         className="h-11 min-w-0 flex-1 rounded-[10px] border border-line-strong bg-white px-3 text-[15px]" />
                  {i > 0 && <button type="button" aria-label="Remove this answer" onClick={() => setAccepted(accepted.filter((_, j) => j !== i))} className="size-11 rounded-lg border border-line-strong">✕</button>}
                </div>
              ))}
              {accepted.length < 10 && <button type="button" onClick={() => setAccepted([...accepted, ''])} className="h-9 w-fit rounded-lg border border-dashed border-[#9c9ab8] px-3 text-sm font-semibold hover:bg-cream">+ Another accepted answer</button>}
            </fieldset>
          )}
          <p className="rounded-lg bg-cream p-3 text-sm">
            Accepting rescores <strong>{rescoreCount} stored attempt{rescoreCount === 1 ? '' : 's'}</strong> and marks this question &ldquo;Answer corrected&rdquo; in their reviews. Guests are not affected, since nothing is stored for them.
          </p>
        </div>
      )}

      <label className="flex flex-col gap-1.5 text-sm font-semibold">One-line note for the learner <span className="font-normal text-muted">Optional</span>
        <input value={comment} maxLength={MAX_COMMENT} onChange={(e) => setComment(e.target.value)} className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px] font-normal" />
        <span className="text-right text-xs font-normal text-muted">{comment.length} of {MAX_COMMENT}</span>
      </label>

      {otherOpen > 0 && (
        <label className="flex items-start gap-2.5 text-sm font-medium">
          <input type="checkbox" checked={closeOthers} onChange={(e) => setCloseOthers(e.target.checked)} className="mt-0.5 size-5 accent-[#4338ca]" />
          <span>Also resolve the other {otherOpen} open challenge{otherOpen === 1 ? '' : 's'} on this question the same way</span>
        </label>
      )}

      {error && <p role="alert" className="rounded-lg bg-[#fde2e4] px-3 py-2 text-sm font-medium text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy} onClick={submit} className="h-11 rounded-[10px] bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? 'Saving…' : 'Resolve challenge'}</button>
        <span className="text-xs text-muted">This challenge and its proof files are deleted 24 hours after you resolve it.</span>
      </div>
    </section>
  );
}
