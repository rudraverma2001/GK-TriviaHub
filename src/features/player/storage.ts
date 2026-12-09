// Small safe wrappers around browser storage. Storage can be blocked or full, so every call is guarded.
function read<T>(store: Storage | undefined, key: string, fallback: T): T {
  try {
    const raw = store?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(store: Storage | undefined, key: string, value: unknown) {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the quiz still works, it just cannot survive a refresh */
  }
}
const session = () => (typeof window === 'undefined' ? undefined : window.sessionStorage);
const local = () => (typeof window === 'undefined' ? undefined : window.localStorage);

export type QueuedLock = { q: string; a: string; t: number };

// picks that are not locked yet: kept for this attempt only, in this browser tab
export const loadPicks = (key: string) => read<Record<string, string>>(session(), `picks:${key}`, {});
export const savePicks = (key: string, v: Record<string, string>) => write(session(), `picks:${key}`, v);

// locks waiting to reach the server (survives a refresh or a dropped connection)
export const loadQueue = (key: string) => read<QueuedLock[]>(local(), `lockq:${key}`, []);
export const saveQueue = (key: string, v: QueuedLock[]) => write(local(), `lockq:${key}`, v);

// guests: everything lives in this tab only
export const loadGuest = (quizId: string) =>
  read<{ deadline: number; locked: Record<string, string> } | null>(session(), `guest:${quizId}`, null);
export const saveGuest = (quizId: string, v: { deadline: number; locked: Record<string, string> }) =>
  write(session(), `guest:${quizId}`, v);

export function clearAttempt(key: string, quizId: string) {
  try {
    session()?.removeItem(`picks:${key}`);
    session()?.removeItem(`guest:${quizId}`);
    local()?.removeItem(`lockq:${key}`);
  } catch {
    /* ignore */
  }
}

export const saveGuestResult = (quizId: string, v: unknown) => write(session(), `guest-result:${quizId}`, v);
export const loadGuestResult = <T,>(quizId: string) => read<T | null>(session(), `guest-result:${quizId}`, null);
