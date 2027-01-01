'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveState } from './types';

/**
 * Keeps a room's state fresh: asks the server every second (slower when the tab is hidden)
 * and counts the timer down smoothly in between. The server is always the one keeping time.
 */
export function useLiveState(load: () => Promise<{ data: LiveState | null; error: string | null }>) {
  const [snap, setSnap] = useState<{ state: LiveState | null; at: number }>({ state: null, at: 0 });
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const loadRef = useRef(load);
  loadRef.current = load;
  const fails = useRef(0);
  const timer = useRef<number | null>(null);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    const res = await loadRef.current();
    if (!alive.current) return;
    if (res.error) {
      fails.current += 1;
      if (fails.current >= 3 || res.error.startsWith('You are not in')) setError(res.error);
    } else {
      fails.current = 0; setError(null);
      setSnap({ state: res.data, at: performance.now() });
    }
  }, []);

  /** Use a state the server just returned from an action, without waiting for the next poll. */
  const apply = useCallback((state: LiveState) => { fails.current = 0; setError(null); setSnap({ state, at: performance.now() }); }, []);

  useEffect(() => {
    alive.current = true;
    const loop = async () => {
      await refresh();
      if (!alive.current) return;
      timer.current = window.setTimeout(loop, document.hidden ? 4000 : 1000);
    };
    void loop();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive.current = false; if (timer.current) window.clearTimeout(timer.current); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh]);

  // Smooth countdown between polls.
  useEffect(() => {
    if (!snap.state?.running) return;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [snap.state?.running]);

  const s = snap.state;
  const remaining = s && s.remaining_ms !== null
    ? (s.running ? Math.max(0, s.remaining_ms - Math.max(0, now - snap.at - s.delay_ms)) : s.remaining_ms) : null;
  return { state: s, remaining, error, refresh, apply };
}
