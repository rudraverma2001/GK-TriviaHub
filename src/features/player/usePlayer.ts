'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AttemptInfo, Paper } from '@/features/quizzes/types';
import { createClient } from '@/lib/supabase/client';
import {
  clearAttempt, loadGuest, loadPicks, loadQueue, saveGuest, savePicks, saveGuestResult, saveQueue, type QueuedLock,
} from './storage';

export type QState = 'none' | 'selected' | 'locked';
export type Phase = 'playing' | 'timeup' | 'submitting';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isNetworkError = (e: { code?: string; message?: string }) =>
  !e.code && /fetch|network|load failed|timeout/i.test(e.message ?? '');

/** All quiz-taking behaviour: picks, locks, timer, offline queue and submitting. */
export function usePlayer(paper: Paper, attempt: AttemptInfo | null) {
  const router = useRouter();
  const guest = attempt === null;
  const quizId = paper.quiz.id;
  const key = attempt ? attempt.attempt_id : `guest-${quizId}`;
  const qs = paper.questions;

  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [locked, setLocked] = useState<Record<string, string>>(attempt?.locked ?? {});
  const [phase, setPhase] = useState<Phase>('playing');
  const [message, setMessage] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  const offset = useRef(0); // server clock minus this device's clock
  const deadline = useRef(0);
  const busy = useRef(false);
  const flushing = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  // ---- load saved state and sync the clock with the server
  useEffect(() => {
    setPicks(loadPicks(key));
    if (attempt) {
      deadline.current = Date.parse(attempt.deadline_at);
      const queued = loadQueue(key);
      if (queued.length) setLocked((l) => ({ ...Object.fromEntries(queued.map((x) => [x.q, x.a])), ...l }));
    } else {
      const saved = loadGuest(quizId);
      deadline.current = saved?.deadline ?? Date.now() + paper.quiz.duration_minutes * 60_000;
      if (saved) setLocked(saved.locked);
      saveGuest(quizId, { deadline: deadline.current, locked: saved?.locked ?? {} });
    }
    setReady(true);
    if (attempt) {
      const t0 = Date.now();
      createClient().rpc('ping').then(({ data }) => {
        if (typeof data === 'string') offset.current = Date.parse(data) - (t0 + Date.now()) / 2;
      });
    }
  }, [attempt, key, quizId, paper.quiz.duration_minutes]);

  useEffect(() => { if (ready) savePicks(key, picks); }, [picks, key, ready]);
  useEffect(() => { if (ready && guest) saveGuest(quizId, { deadline: deadline.current, locked }); }, [locked, guest, quizId, ready]);

  // ---- sending locked answers (they wait in a queue when the connection drops)
  const flush = useCallback(async (): Promise<boolean> => {
    if (!attempt) return true;
    if (flushing.current) return false;
    flushing.current = true;
    try {
      const supabase = createClient();
      let queue = loadQueue(key);
      while (queue.length) {
        const item = queue[0];
        const { error } = await supabase.rpc('lock_answer', {
          p_attempt_id: attempt.attempt_id,
          p_question_id: item.q,
          p_answer: item.a,
          p_locked_at: new Date(item.t).toISOString(),
        });
        if (error && isNetworkError(error)) return false;
        if (error) {
          setLocked((l) => { const n = { ...l }; delete n[item.q]; return n; });
          setMessage(/time is up/i.test(error.message) ? 'Time was up before one of your answers arrived, so it was not counted.' : error.message);
        }
        queue = queue.slice(1);
        saveQueue(key, queue);
      }
      return true;
    } finally {
      flushing.current = false;
    }
  }, [attempt, key]);

  useEffect(() => {
    if (!attempt) return;
    const run = () => { if (loadQueue(key).length) void flush(); };
    const id = setInterval(run, 4000);
    window.addEventListener('online', run);
    return () => { clearInterval(id); window.removeEventListener('online', run); };
  }, [attempt, key, flush]);

  // ---- finishing
  const finish = useCallback(async (auto: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setPhase(auto ? 'timeup' : 'submitting');
    setMessage('');

    if (!attempt) {
      const { data, error } = await createClient().rpc('grade_guest_attempt', { p_quiz_id: quizId, p_answers: lockedRef.current });
      if (error) { setMessage(error.message); setPhase('playing'); busy.current = false; return; }
      saveGuestResult(quizId, { ...(data as object), submitted_at: new Date().toISOString() });
      clearAttempt(key, quizId);
      router.push(`/results/guest?quiz=${quizId}`);
      return;
    }
    for (;;) {
      if (await flush()) break;
      if (!auto) {
        setMessage('You seem to be offline. Your locked answers are saved on this device. Reconnect and press Submit again.');
        setPhase('playing');
        busy.current = false;
        return;
      }
      setMessage('Reconnecting… your locked answers are saved on this device and will be sent as soon as you are back online.');
      await sleep(3000);
    }
    for (;;) {
      const { error } = await createClient().rpc('submit_attempt', { p_attempt_id: attempt.attempt_id });
      if (!error) break;
      if (isNetworkError(error) && auto) { await sleep(3000); continue; }
      setMessage(isNetworkError(error) ? 'You seem to be offline. Reconnect and press Submit again.' : error.message);
      setPhase('playing');
      busy.current = false;
      return;
    }
    clearAttempt(key, quizId);
    router.push(`/results/${attempt.attempt_id}`);
  }, [attempt, flush, key, quizId, router]);

  // ---- the timer
  useEffect(() => {
    if (!ready) return;
    const tick = () => {
      const left = deadline.current - (Date.now() + offset.current);
      setRemaining(Math.max(0, left));
      if (left <= 0) void finish(true);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [ready, finish]);

  // ---- actions
  const q = qs[index];
  const stateOf = useCallback(
    (id: string): QState => (locked[id] ? 'locked' : picks[id]?.trim() ? 'selected' : 'none'),
    [locked, picks],
  );

  const setPick = (id: string, value: string) =>
    setPicks((p) => {
      const n = { ...p };
      if (value.trim() === '' || n[id] === value && qs.find((x) => x.id === id)?.type === 'mcq') delete n[id]; // tap again to deselect
      else n[id] = value;
      return n;
    });

  const lock = () => {
    if (phase !== 'playing' || remaining === 0) return;
    const answer = picks[q.id]?.trim();
    if (!answer || locked[q.id]) return;
    setLocked((l) => ({ ...l, [q.id]: answer }));
    setPicks((p) => { const n = { ...p }; delete n[q.id]; return n; });
    if (attempt) {
      saveQueue(key, [...loadQueue(key), { q: q.id, a: answer, t: Date.now() + offset.current } satisfies QueuedLock]);
      void flush();
    }
  };

  const counts = useMemo(() => {
    const lockedCount = qs.filter((x) => locked[x.id]).length;
    const selected = qs.filter((x) => !locked[x.id] && picks[x.id]?.trim());
    return {
      total: qs.length,
      locked: lockedCount,
      selectedNotLocked: selected.length,
      firstSelectedIndex: selected.length ? qs.findIndex((x) => x.id === selected[0].id) : -1,
      notAnswered: qs.length - lockedCount - selected.length,
      left: qs.length - lockedCount,
    };
  }, [qs, locked, picks]);

  return {
    guest, qs, q, index, setIndex, picks, setPick, locked, stateOf, lock, counts,
    phase, message, remaining, ready, finish,
  };
}
