'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { RichContent, hasRichText } from '@/components/rich/RichContent';
import { cleanupOrphans } from '@/features/questions/images';
import { createClient } from '@/lib/supabase/client';
import { formatClock } from '@/lib/format';
import { Ladder } from './Ladder';
import { TimerRing } from './TimerRing';
import { LETTERS, LIFELINES, STAGE_LABEL, formatPoints, type LiveState } from './types';
import { useLiveState } from './useLiveState';

const big = 'h-12 rounded-[10px] px-6 text-base font-bold disabled:opacity-50';
const primary = `${big} bg-brand text-white hover:bg-brand-dark`;
const quiet = `${big} border border-line-strong bg-white`;

const PHASE_TEXT: Record<LiveState['phase'], string> = {
  lobby: 'Waiting to start', blank: 'Screen is empty', question: 'Question is showing', options: 'Options are showing',
  locked: 'Answer locked', revealed: 'Answer revealed', ended: 'Game over',
};

/** The quiz master's controls for one room. Everything the contestant sees is moved from here, one step at a time. */
export function HostConsole({ roomId }: { roomId: string }) {
  const router = useRouter();
  const supabase = createClient();
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('live_host_state', { p_room_id: roomId });
    return { data: (data as LiveState) ?? null, error: error?.message ?? null };
  }, [supabase, roomId]);
  const { state: s, remaining, error, refresh, apply } = useLiveState(load);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [copied, setCopied] = useState(false);
  const [strike, setStrike] = useState<number[]>([]);   // options ticked for removal in 50:50
  const [hintText, setHintText] = useState('');

  if (error) return <p role="alert" className="rounded-xl bg-[#fde2e4] p-4 text-danger">{error} <Link href="/admin/live" className="font-semibold underline">Back to live rooms</Link></p>;
  if (!s) return <p className="text-muted">Loading the room…</p>;

  async function go(action: string, arg?: Record<string, unknown>) {
    setBusy(true); setMsg(null);
    const { data, error: e } = await supabase.rpc('live_host_do', { p_room_id: roomId, p_action: action, p_arg: arg ?? null });
    setBusy(false);
    if (e) { setMsg(e.message); void refresh(); return; }
    apply(data as LiveState);
    setStrike([]); setHintText('');
  }
  async function close() {
    setBusy(true);
    const { error: e } = await supabase.rpc('live_close', { p_room_id: roomId });
    if (e) { setMsg(e.message); setBusy(false); setConfirmClose(false); return; }
    void cleanupOrphans(supabase);
    router.push('/admin/live'); router.refresh();
  }

  const q = s.question;
  const correct = s.answer?.correct_option ?? null;
  const ph = s.phase;
  const timed = s.limit_ms !== null && remaining !== null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/admin/live" className="py-2 text-sm font-semibold text-brand hover:underline">← Live rooms</Link>
        <h1 className="min-w-0 flex-1 break-words font-display text-2xl font-bold">{s.set_title}</h1>
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(s.code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                className="rounded-xl border border-line-strong bg-white px-4 py-2 font-display text-xl font-bold tracking-[0.25em] text-brand" title="Copy the room code">
          {s.code}<span className="ml-2 font-sans text-xs font-semibold tracking-normal text-muted">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </header>

      <p className="rounded-xl bg-cream px-4 py-2.5 text-sm">
        {s.contestant_joined ? <>Contestant: <strong>{s.contestant_name || 'Joined'}</strong></> : 'Waiting for the contestant to enter the code.'}
        <span className="text-muted"> · {PHASE_TEXT[ph]}{ph !== 'lobby' && ph !== 'ended' ? ` · Question ${s.index} · ${STAGE_LABEL[s.stage]}` : ''}</span>
      </p>
      {s.quit_confirmed && ph !== 'ended' && <p className="rounded-xl bg-cream px-4 py-2.5 text-sm font-semibold">The contestant is quitting: he keeps {formatPoints(s.current)} whatever his guess.</p>}
      {s.quit_prompt && <p className="rounded-xl bg-note px-4 py-2.5 text-sm font-semibold">The contestant is deciding about quitting. The timer is held; use Resume timer if he carries on.</p>}
      {msg && <p role="alert" className="rounded-xl bg-[#fde2e4] p-3 text-sm font-medium text-danger">{msg}</p>}

      {s.quit_requested && ph !== 'ended' && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-[#f3d88a] bg-note p-4">
          <p className="min-w-0 flex-1 text-sm font-semibold">The contestant wants to quit and take {formatPoints(s.current)}. If you allow it, he still guesses this question and keeps those points whether he is right or wrong.</p>
          <button type="button" disabled={busy} onClick={() => void go('decline_quit')} className="h-10 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold">Keep playing</button>
          <button type="button" disabled={busy} onClick={() => void go('confirm_quit')} className="h-10 rounded-[10px] bg-brand px-4 text-sm font-bold text-white">Allow quit</button>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_230px]">
        <div className="flex min-w-0 flex-col gap-4">
          {ph === 'ended' ? (
            <section className="rounded-2xl border border-line bg-white p-6 text-center">
              <p className="text-muted">{s.outcome === 'won' ? 'The contestant cleared all 12 questions' : s.outcome === 'quit' ? 'The contestant quit' : s.outcome === 'timeout' ? 'The contestant ran out of time' : 'The contestant got one wrong'}</p>
              <p className="mt-2 font-display text-3xl font-bold">{formatPoints(s.final_points ?? 0)}</p>
            </section>
          ) : (
            <section aria-label="Current question" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
              <p className="text-sm font-semibold text-muted">Question {s.index} of {s.total} · {formatPoints(s.points[s.index - 1])}</p>
              {/* the quiz master sees what the contestant sees: empty bars until the question / options are shown */}
              {timed && ph !== 'lobby' && <TimerRing remainingMs={remaining!} limitMs={s.limit_ms!} />}
              <div className="min-h-[88px] rounded-xl bg-cream p-4">{q && <RichContent doc={q.body} />}</div>
              <ol className="grid gap-2 md:grid-cols-2">
                {!q?.options && [0, 1, 2, 3].map((i) => <li key={i} aria-hidden className="min-h-[52px] rounded-xl border-2 border-line bg-white/60" />)}
                {(q?.options ?? []).map((o, i) => {
                  const isCorrect = i === correct;               // only known after locking
                  const gone = s.removed.includes(i);
                  const locked = ph === 'locked' || ph === 'revealed';
                  const mark = locked ? s.locked_option === i : s.picked === i;
                  const fifty = s.lifeline_active === 'fifty';
                  const blocked = fifty && s.protected_option === i;
                  const ticked = strike.includes(i);
                  const tone = isCorrect ? 'border-good bg-[#ecfdf3]' : ticked ? 'border-danger bg-[#fde2e4]' : mark ? 'border-brand bg-[#eef2ff]' : 'border-line bg-white';
                  const body = (
                    <>
                      <span className={`flex w-10 shrink-0 items-center justify-center self-stretch font-bold ${isCorrect ? 'bg-good text-white' : mark ? 'bg-brand text-white' : 'bg-[#ecebf3]'}`}>{LETTERS[i]}</span>
                      <span className={`min-w-0 flex-1 break-words px-3 py-2.5 text-left text-[15px] ${gone ? 'opacity-50' : ''}`}>{gone ? '' : o}</span>
                      <span className="flex flex-col items-end justify-center gap-0.5 pr-3 text-xs font-bold uppercase">
                        {isCorrect && <span className="text-good">Correct</span>}
                        {mark && <span className="text-brand">{locked ? 'Locked' : 'Selected'}</span>}
                        {gone && <span className="text-muted">Removed</span>}
                        {fifty && blocked && <span className="text-muted">Cannot remove</span>}
                        {ticked && <span className="text-danger">Remove</span>}
                      </span>
                    </>
                  );
                  const cls = `flex min-h-[52px] w-full items-stretch overflow-hidden rounded-xl border-2 ${tone}`;
                  if (fifty && !gone) {
                    return <li key={i}><button type="button" disabled={blocked || busy} aria-pressed={ticked} className={`${cls} ${blocked ? 'opacity-50' : ''}`}
                      onClick={() => setStrike((a) => (a.includes(i) ? a.filter((x) => x !== i) : a.length < 2 ? [...a, i] : [a[1], i]))}>{body}</button></li>;
                  }
                  return <li key={i}><div className={cls}>{body}</div></li>;
                })}
              </ol>
              {ph === 'options' && !s.lifeline_active && s.picked === null && <p className="text-sm text-muted">Waiting for the contestant to select an option.</p>}
              {s.answer && hasRichText(s.answer.explanation) && (
                <div className="rounded-xl bg-cream p-3 text-sm"><p className="mb-1 text-xs font-bold uppercase text-muted">Explanation</p><RichContent doc={s.answer.explanation} /></div>
              )}
            </section>
          )}

          {ph !== 'ended' && (
            <section aria-label="Controls" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
              {timed && ph === 'options' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`rounded-full px-4 py-1.5 font-display text-lg font-bold tabular-nums text-white ${remaining! <= 10000 ? 'bg-[#b91c1c]' : 'bg-night-2'}`}>{formatClock(remaining!)}</span>
                  <button type="button" disabled={busy || s.lifeline_active === 'fifty' || s.lifeline_active === 'hint'} onClick={() => void go(s.running ? 'pause' : 'resume')} className={quiet}>{s.running ? 'Pause timer' : 'Resume timer'}</button>
                  {!s.running && <span className="text-sm text-muted">Timer is stopped</span>}
                </div>
              )}
              {ph === 'options' && !timed && <p className="text-sm text-muted">No timer in this stage.</p>}

              {s.lifelines.length > 0 && ph !== 'lobby' && (
                <div className="flex flex-col gap-3 rounded-xl bg-cream p-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">Lifelines</p>
                  <div className="flex flex-wrap gap-2 text-sm font-semibold">
                    {LIFELINES.filter((l) => s.lifelines.includes(l.key)).map((l) => (
                      <span key={l.key} className={`rounded-full border px-3 py-1 ${s.lifelines_used.includes(l.key) ? 'border-line text-muted line-through' : 'border-line-strong bg-white'}`}>{l.label}</span>
                    ))}
                  </div>
                  {s.lifeline_request && !s.lifeline_active && (
                    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-[#f3d88a] bg-note p-3">
                      <p className="min-w-0 flex-1 text-sm font-semibold">Contestant asked for {LIFELINES.find((l) => l.key === s.lifeline_request)?.label}.</p>
                      <button type="button" disabled={busy} onClick={() => void go('lifeline_dismiss')} className="h-10 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold">Not now</button>
                      <button type="button" disabled={busy} onClick={() => void go('lifeline_start')} className="h-10 rounded-[10px] bg-brand px-4 text-sm font-bold text-white">Use it (stops the timer)</button>
                    </div>
                  )}
                  {s.lifeline_active === 'fifty' && (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm font-semibold">50:50 · tap two options to remove. The correct one is disabled.</p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy} onClick={() => void go('lifeline_dismiss')} className="h-10 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold">Cancel</button>
                        <button type="button" disabled={busy || strike.length !== 2} onClick={() => void go('fifty_apply', { options: strike })} className="h-10 rounded-[10px] bg-brand px-4 text-sm font-bold text-white disabled:opacity-50">Remove these two</button>
                      </div>
                      <p className="text-xs text-muted">The timer restarts by itself 2 seconds after this.</p>
                    </div>
                  )}
                  {s.lifeline_active === 'hint' && (
                    <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void go('hint_apply', { text: hintText }); }}>
                      <label className="text-sm font-semibold" htmlFor="hint-text">Write the hint</label>
                      <textarea id="hint-text" autoFocus value={hintText} onChange={(e) => setHintText(e.target.value)} maxLength={300} rows={2} className="rounded-[10px] border border-line-strong bg-white px-3 py-2 text-[15px] font-normal" />
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy} onClick={() => void go('lifeline_dismiss')} className="h-10 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold">Cancel</button>
                        <button type="submit" disabled={busy || !hintText.trim()} className="h-10 rounded-[10px] bg-brand px-4 text-sm font-bold text-white disabled:opacity-50">Show hint</button>
                      </div>
                      <p className="text-xs text-muted">The timer restarts by itself 2 seconds after this.</p>
                    </form>
                  )}
                  {s.lifeline_active === 'companion' && (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="min-w-0 flex-1 text-sm font-semibold">Ask a companion{timed ? ' · the timer stays stopped until you resume' : ''}.</p>
                      <button type="button" disabled={busy} onClick={() => void go('resume')} className="h-10 rounded-[10px] bg-brand px-4 text-sm font-bold text-white">Companion is done{timed ? ' · resume' : ''}</button>
                    </div>
                  )}
                </div>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {(ph === 'lobby' || ph === 'blank') && <button type="button" disabled={busy || !s.contestant_joined} onClick={() => void go('show_question')} className={primary}>Show question</button>}
                {ph === 'question' && <button type="button" disabled={busy} onClick={() => void go('show_options')} className={primary}>Show options{s.limit_ms ? ' & start timer' : ''}</button>}
                {ph === 'options' && <button type="button" disabled={busy || s.picked === null || !!s.lifeline_active} onClick={() => void go('lock')} className={primary}>{s.picked === null ? 'Waiting for the contestant' : `Lock ${LETTERS[s.picked]}`}</button>}
                {ph === 'locked' && <button type="button" disabled={busy} onClick={() => void go('reveal')} className={primary}>Reveal answer</button>}
                {ph === 'revealed' && <button type="button" disabled={busy} onClick={() => void go('next')} className={primary}>{s.outcome ? 'Show final result' : 'Next question'}</button>}
              </div>
              
              {ph === 'revealed' && s.outcome === 'quit' && <p className="text-sm text-muted">Contestant quit and takes {formatPoints(s.final_points ?? 0)}. {s.timed_out ? 'No guess was made.' : s.answer?.was_correct ? 'The guess was right.' : 'The guess was wrong.'}</p>}
              {ph === 'revealed' && s.outcome !== 'quit' && <p className="text-sm text-muted">{s.answer?.was_correct ? 'Correct.' : `Wrong or out of time: the contestant takes ${formatPoints(s.final_points ?? 0)}.`}</p>}
              
            </section>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setConfirmClose(true)} className="h-10 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold text-danger">
              {ph === 'ended' ? 'Close room and delete set' : 'End and delete room'}
            </button>
          </div>

        </div>
        <aside><Ladder points={s.points} current={ph === 'lobby' || ph === 'ended' ? 0 : s.index} cleared={s.cleared} /></aside>
      </div>

      {confirmClose && (
        <Modal title="End this room?" onClose={() => setConfirmClose(false)}>
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">End this room?</h2>
            <p className="text-sm leading-relaxed">The room and its question set are deleted. Questions in the question bank stay. Nothing from this game is saved.</p>
            <div className="flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setConfirmClose(false)} className="h-10 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold">Keep it</button>
              <button type="button" disabled={busy} onClick={() => void close()} className="h-10 rounded-[10px] bg-danger px-5 text-sm font-bold text-white">Delete room</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
