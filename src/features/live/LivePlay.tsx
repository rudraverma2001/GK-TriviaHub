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
    return <Frame><div className="mx-auto mt-24 max-w-sm rounded-2xl border border-[#4a2f78] bg-[#2b1a47] p-6 text-center">
      <p className="text-lg font-semibold">Cannot open this room</p>
      <p className="mt-2 text-sm text-[#d9c9f0]">{error}</p>
      <Link href="/live" className="mt-5 inline-block rounded-xl bg-[#bef264] px-5 py-2.5 font-semibold text-[#1d1030]">Back</Link>
    </div></Frame>;
  }
  if (!s) return <Frame><p className="mt-24 text-center text-[#d9c9f0]">Connecting…</p></Frame>;

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => { await fn(); await refresh(); };
  const pick = (i: number) => act(() => supabase.rpc('live_pick', { p_code: code, p_option: i }));
  const ask = (kind: string) => act(() => supabase.rpc('live_request_lifeline', { p_code: code, p_kind: kind }));
  const quit = (on: boolean) => act(() => supabase.rpc('live_request_quit', { p_code: code, p_on: on }));

  const ended = s.phase === 'ended';
  const inGame = ['blank', 'question', 'options', 'locked', 'revealed'].includes(s.phase);
  const opts = s.question?.options ?? null;
  const correct = s.answer?.correct_option ?? null;
  const revealed = s.phase === 'revealed';
  const canPick = s.phase === 'options' && !s.lifeline_active;
  const canQuit = ['lobby', 'blank', 'question', 'options'].includes(s.phase);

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
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-sm">
        <span className="font-display font-bold tracking-wide">Room <span className="text-[#bef264]">{s.code}</span></span>
        <span className="text-[#d9c9f0]">{inGame ? STAGE_LABEL[s.stage] : ''}</span>
      </header>

      <div className="mx-auto grid max-w-5xl gap-4 px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:grid-cols-[1fr_230px]">
        <main id="main" className="min-w-0">
          {ended ? (
            <EndCard s={s} />
          ) : s.phase === 'lobby' ? (
            <div className="rounded-2xl border border-[#4a2f78] bg-[#2b1a47] p-8 text-center">
              <p className="font-display text-2xl font-bold">You are in</p>
              <p className="mt-2 text-[#d9c9f0]">The game will begin shortly.</p>
            </div>
          ) : (
            <section className="rounded-2xl border border-[#4a2f78] bg-[#2b1a47] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between text-sm text-[#d9c9f0]">
                <span className="font-semibold text-white">Question {s.index} of {s.total}</span>
                <span className="rounded-full bg-[#3b2560] px-3 py-1 font-semibold text-[#bef264]">{formatPoints(s.points[s.index - 1])}</span>
              </div>

              {s.limit_ms !== null && remaining !== null && s.phase !== 'revealed' && (
                <div className="mb-4"><TimerRing remainingMs={remaining} limitMs={s.limit_ms} /></div>
              )}

              {/* question bar stays empty until the quiz master shows it */}
              <div className="min-h-[88px] rounded-xl border border-[#4a2f78] bg-[#1d1030] p-4 text-[17px] leading-relaxed">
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
                  if (!opts) return <div key={i} className="min-h-[52px] rounded-xl border-2 border-[#4a2f78]/60 bg-[#2b1a47]/40" aria-hidden />;
                  if (text === undefined || text === '') return null;
                  if (s.removed.includes(i)) return <div key={i} className="hidden min-h-[52px] md:block" aria-hidden />;
                  return <OptionBox key={i} index={i} text={text} tone={tone(i)} onClick={canPick ? () => pick(i) : undefined}
                                    note={s.phase === 'locked' && i === s.locked_option ? 'Locked' : undefined} />;
                })}
              </div>

              {s.hint && (
                <p className="mt-4 rounded-xl border border-[#bef264]/50 bg-[#1d1030] px-4 py-3 text-[15px]"><span className="mr-2 text-xs font-bold uppercase tracking-wide text-[#bef264]">Hint</span>{s.hint}</p>
              )}
              {inGame && s.phase !== 'revealed' && s.phase !== 'locked' && <Lifelines s={s} onAsk={(k) => void ask(k)} />}

              {revealed && (
                <div className="mt-4">
                  <p className={`rounded-xl px-4 py-3 text-center font-display text-lg font-bold ${s.answer?.was_correct ? 'bg-[#0f3a25] text-[#86efac]' : 'bg-[#4a1620] text-[#fca5a5]'}`}>
                    {s.answer?.was_correct
                      ? (s.outcome === 'won' ? `You won ${formatPoints(s.final_points ?? 0)}!` : `Correct · ${formatPoints(s.points[s.index - 1])}`)
                      : s.outcome === 'timeout' ? `Time is up · you take ${formatPoints(s.final_points ?? 0)}` : `Out · you take ${formatPoints(s.final_points ?? 0)}`}
                  </p>
                  {s.answer && hasRichText(s.answer.explanation) && (
                    <div className="mt-3 rounded-xl border border-[#4a2f78] bg-[#1d1030] p-4 text-[15px]">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#bef264]">Explanation</p>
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
                ? <button type="button" onClick={() => quit(false)} className="rounded-xl border border-[#4a2f78] px-4 py-2 text-sm text-[#d9c9f0]">Quit requested · tap to cancel</button>
                : <button type="button" onClick={() => setConfirmQuit(true)} className="rounded-xl border border-[#4a2f78] px-4 py-2 text-sm font-semibold text-[#d9c9f0] hover:border-[#bef264]/60">Quit · take {formatPoints(s.current)}</button>}
            </div>
          )}
        </main>

        {!ended && (
          <aside className="order-last lg:order-none">
            <details className="lg:hidden">
              <summary className="cursor-pointer rounded-xl border border-[#4a2f78] bg-[#2b1a47] px-4 py-3 text-sm font-semibold">Points ladder · question {s.index} of {s.total}</summary>
              <div className="mt-2"><Ladder dark points={s.points} current={s.index} cleared={s.cleared} /></div>
            </details>
            <div className="hidden lg:block"><Ladder dark points={s.points} current={s.index} cleared={s.cleared} /></div>
          </aside>
        )}
      </div>

      {confirmQuit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl border border-[#4a2f78] bg-[#2b1a47] p-6 text-center">
            <p className="font-display text-lg font-bold">Quit and take {formatPoints(s.current)}?</p>
            <p className="mt-2 text-sm text-[#d9c9f0]">The quiz master will confirm.</p>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setConfirmQuit(false)} className="flex-1 rounded-xl border border-[#4a2f78] py-2.5 font-semibold">Keep playing</button>
              <button type="button" onClick={() => { setConfirmQuit(false); void quit(true); }} className="flex-1 rounded-xl bg-[#bef264] py-2.5 font-semibold text-[#1d1030]">Quit</button>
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
    <div className="rounded-2xl border border-[#4a2f78] bg-[#2b1a47] p-8 text-center">
      <p className="text-[#d9c9f0]">{msg}</p>
      <p className="mt-3 text-sm uppercase tracking-wide text-[#bef264]">You take home</p>
      <p className="mt-1 font-display text-4xl font-bold">{formatPoints(s.final_points ?? 0)}</p>
      <Link href="/" className="mt-6 inline-block rounded-xl bg-[#bef264] px-5 py-2.5 font-semibold text-[#1d1030]">Back to the site</Link>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#1d1030] text-white">{children}</div>;
}
