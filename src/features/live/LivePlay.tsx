'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { RichContent, hasRichText, questionImageUrl } from '@/components/rich/RichContent';
import { createClient } from '@/lib/supabase/client';
import { Ladder } from './Ladder';
import { Lifelines } from './Lifelines';
import { OptionBox, type OptionTone } from './OptionBox';
import { TimerRing } from './TimerRing';
import { STAGE_LABEL, formatPoints, type LiveState } from './types';
import { useLiveState } from './useLiveState';

/** The contestant's screen. It only ever shows what the quiz master has revealed so far. */
export function LivePlay({ code }: { code: string }) {
  const supabase = createClient();
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('live_contestant_state', { p_code: code });
    return { data: (data as LiveState) ?? null, error: error?.message ?? null };
  }, [supabase, code]);
  const { state: s, remaining, error, refresh } = useLiveState(load);
  const [confirmQuit, setConfirmQuit] = useState(false);

  if (error) {
    return <Frame><div className="mx-auto mt-24 max-w-sm rounded-2xl border border-[#2a4257] bg-[#14202c] p-6 text-center">
      <p className="text-lg font-semibold">Cannot open this room</p>
      <p className="mt-2 text-sm text-[#b6c6d4]">{error}</p>
      <Link href="/live" className="mt-5 inline-block rounded-xl bg-[#f4a98a] px-5 py-2.5 font-semibold text-[#0f1923]">Back</Link>
    </div></Frame>;
  }
  if (!s) return <Frame><p className="mt-24 text-center text-[#b6c6d4]">Connecting…</p></Frame>;

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => { await fn(); await refresh(); };
  const pick = (i: number) => act(() => supabase.rpc('live_pick', { p_code: code, p_option: i }));
  const ask = (kind: string) => act(() => supabase.rpc('live_request_lifeline', { p_code: code, p_kind: kind }));
  const quit = (on: boolean) => act(() => supabase.rpc('live_request_quit', { p_code: code, p_on: on }));
  // Opening the pop-up in the last 5 seconds holds the clock; "Keep playing" releases it.
  const promptQuit = (open: boolean) => { setConfirmQuit(open); void act(() => supabase.rpc('live_quit_prompt', { p_code: code, p_open: open })); };

  const ended = s.phase === 'ended';
  const inGame = ['blank', 'question', 'options', 'locked', 'revealed'].includes(s.phase);
  const opts = s.question?.options ?? null;
  const correct = s.answer?.correct_option ?? null;
  const revealed = s.phase === 'revealed';
  const canPick = s.phase === 'options' && !s.lifeline_active && !s.quit_prompt;
  const canQuit = ['lobby', 'blank', 'question', 'options'].includes(s.phase) && !s.quit_confirmed;

  const tone = (i: number): OptionTone => {
    if (revealed) {
      if (i === correct) return 'correct';
      if (i === s.locked_option) return 'wrong';
      return 'dim';
    }
    if (s.phase === 'locked') return i === s.locked_option ? 'locked' : 'dim';
    return i === s.picked ? 'picked' : 'plain';
  };

  return (
    <Frame>
      <header className="mx-auto flex max-w-[1280px] items-center justify-between px-4 sm:px-6 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-sm">
        <span className="font-display font-bold tracking-wide">Room <span className="text-[#f4a98a]">{s.code}</span></span>
        <span className="text-[#b6c6d4]">{inGame ? STAGE_LABEL[s.stage] : ''}</span>
      </header>

      <div className="mx-auto grid max-w-[1280px] gap-6 px-4 sm:px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:grid-cols-[1fr_280px]">
        <main id="main" className="min-w-0">
          {ended ? (
            <EndCard s={s} />
          ) : s.phase === 'lobby' ? (
            <div className="rounded-2xl border border-[#2a4257] bg-[#14202c] p-8 text-center">
              <p className="font-display text-2xl font-bold">You are in</p>
              <p className="mt-2 text-[#b6c6d4]">The game will begin shortly.</p>
            </div>
          ) : (
            <section className="rounded-2xl border border-[#2a4257] bg-[#14202c] p-4 sm:p-6 lg:p-8">
              <div className="mb-3 flex items-center justify-between text-sm text-[#b6c6d4]">
                <span className="font-semibold text-white">Question {s.index} of {s.total}</span>
                <span className="rounded-full bg-[#243b50] px-3 py-1 font-semibold text-[#f4a98a]">{formatPoints(s.points[s.index - 1])}</span>
              </div>

              {s.limit_ms !== null && remaining !== null && (
                <div className="mb-4"><TimerRing remainingMs={remaining} limitMs={s.limit_ms} /></div>
              )}

              {/* question bar stays empty until the quiz master shows it */}
              <div className="min-h-[88px] rounded-xl border border-[#2a4257] bg-[#1b2d3e] p-4 text-[17px] leading-relaxed lg:p-6 lg:text-[21px]">
                {s.question && <>
                  {s.question.image_path && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={questionImageUrl(s.question.image_path) ?? ''} alt="" className="mb-3 max-h-64 w-auto rounded-lg" />
                  )}
                  <RichContent doc={s.question.body} />
                </>}
              </div>

              {/* two by two on bigger screens; a removed option leaves an empty space so the others do not jump */}
              <div className="mt-4 grid gap-2.5 md:grid-cols-2" aria-live="polite">
                {[0, 1, 2, 3].map((i) => {
                  const text = opts?.[i];
                  if (!opts) return <div key={i} className="min-h-[52px] rounded-xl border-2 border-[#2a4257]/60 bg-[#14202c]/40" aria-hidden />;
                  if (text === undefined || text === '') return null;
                  // 50:50: the box stays where it is, only its text goes
                  if (s.removed.includes(i)) return <OptionBox key={i} index={i} text="" tone="blank" />;
                  return <OptionBox key={i} index={i} text={text} tone={tone(i)} onClick={canPick ? () => pick(i) : undefined} />;
                })}
              </div>

              {s.quit_confirmed && ['question', 'options', 'locked'].includes(s.phase) && <p className="mt-4 rounded-xl bg-[#243b50] px-4 py-3 text-center text-sm">You are quitting. Make your guess: you keep {formatPoints(s.current)} either way.</p>}
              {s.hint && (
                <p className="mt-4 rounded-xl border border-[#f4a98a]/50 bg-[#1b2d3e] px-4 py-3 text-[15px]"><span className="mr-2 text-xs font-bold uppercase tracking-wide text-[#f4a98a]">Hint</span>{s.hint}</p>
              )}
              {inGame && s.phase !== 'revealed' && s.phase !== 'locked' && <Lifelines s={s} onAsk={(k) => void ask(k)} />}

              {revealed && (
                <div className="mt-4">
                  <p className={`rounded-xl px-4 py-3 text-center font-display text-lg font-bold ${s.outcome === 'quit' ? 'bg-[#243b50] text-white' : s.answer?.was_correct ? 'bg-[#1d3a2a] text-[#86efac]' : 'bg-[#4a1f2a] text-[#fca5a5]'}`}>
                    {s.outcome === 'quit'
                      ? `You quit · you take ${formatPoints(s.final_points ?? 0)}`
                      : s.answer?.was_correct
                        ? (s.outcome === 'won' ? `You won ${formatPoints(s.final_points ?? 0)}!` : `Correct · ${formatPoints(s.points[s.index - 1])}`)
                        : s.outcome === 'timeout' ? `Time is up · you take ${formatPoints(s.final_points ?? 0)}` : `Out · you take ${formatPoints(s.final_points ?? 0)}`}
                  </p>
                  {s.outcome === 'quit' && <p className="mt-1.5 text-center text-sm text-[#b6c6d4]">{s.timed_out ? 'Time ran out before you answered.' : s.answer?.was_correct ? 'Your guess was right.' : 'Your guess was wrong.'}</p>}
                  {s.answer && hasRichText(s.answer.explanation) && (
                    <div className="mt-3 rounded-xl border border-[#2a4257] bg-[#1b2d3e] p-4 text-[15px]">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#f4a98a]">Explanation</p>
                      <RichContent doc={s.answer.explanation} />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {canQuit && !ended && (
            <div className="mt-4 text-center">
              {s.quit_requested
                ? <button type="button" onClick={() => quit(false)} className="rounded-xl border border-[#2a4257] px-4 py-2 text-sm text-[#b6c6d4]">Quit requested · tap to cancel</button>
                : <button type="button" onClick={() => promptQuit(true)} className="rounded-xl border border-[#2a4257] px-4 py-2 text-sm font-semibold text-[#b6c6d4] hover:border-[#f4a98a]/60">Quit · take {formatPoints(s.current)}</button>}
            </div>
          )}
        </main>

        {!ended && (
          <aside className="order-last lg:order-none">
            <details className="lg:hidden">
              <summary className="cursor-pointer rounded-xl border border-[#2a4257] bg-[#14202c] px-4 py-3 text-sm font-semibold">Points ladder · question {s.index} of {s.total}</summary>
              <div className="mt-2"><Ladder dark points={s.points} current={s.index} cleared={s.cleared} /></div>
            </details>
            <div className="hidden lg:block"><Ladder dark points={s.points} current={s.index} cleared={s.cleared} /></div>
          </aside>
        )}
      </div>

      {confirmQuit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl border border-[#2a4257] bg-[#14202c] p-6 text-center">
            <p className="font-display text-lg font-bold">Quit and take {formatPoints(s.current)}?</p>
            <p className="mt-2 text-sm text-[#b6c6d4]">The quiz master will confirm. You will still get to guess this question and keep your points either way.</p>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => promptQuit(false)} className="flex-1 rounded-xl border border-[#2a4257] py-2.5 font-semibold">Keep playing</button>
              <button type="button" onClick={() => { setConfirmQuit(false); void quit(true); }} className="flex-1 rounded-xl bg-[#f4a98a] py-2.5 font-semibold text-[#0f1923]">Quit</button>
            </div>
          </div>
        </div>
      )}
    </Frame>
  );
}

function EndCard({ s }: { s: LiveState }) {
  const msg = s.outcome === 'won' ? 'You cleared all 10 questions!' : s.outcome === 'quit' ? 'You quit the game' : s.outcome === 'timeout' ? 'Time ran out' : 'Game over';
  return (
    <div className="rounded-2xl border border-[#2a4257] bg-[#14202c] p-8 text-center">
      <p className="text-[#b6c6d4]">{msg}</p>
      <p className="mt-3 text-sm uppercase tracking-wide text-[#f4a98a]">You take home</p>
      <p className="mt-1 font-display text-4xl font-bold">{formatPoints(s.final_points ?? 0)}</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-[#f4a98a] px-5 py-2.5 font-semibold text-[#0f1923]">Back to the site</Link>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#0f1923] text-white">{children}</div>;
}
