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

// Guest results stay in this browser (localStorage), so they survive closing the tab and opening the email confirmation link in a new one.
const GUEST_RESULT = 'guest-result:';
export type StoredGuestResult = { quiz: { id: string; title: string }; score: number; max_score: number; submitted_at?: string; questions: { id: string; your_answer: string | null; is_answered: boolean }[] };
export const saveGuestResult = (quizId: string, v: unknown) => write(local(), GUEST_RESULT + quizId, v);
export const loadGuestResult = <T,>(quizId: string) => read<T | null>(local(), GUEST_RESULT + quizId, null);
export function clearGuestResult(quizId: string) {
  try { local()?.removeItem(GUEST_RESULT + quizId); } catch { /* ignore */ }
}
/** Every guest result kept in this browser, newest first. */
export function listGuestResults(): { quizId: string; result: StoredGuestResult }[] {
  const store = local();
  if (!store) return [];
  const out: { quizId: string; result: StoredGuestResult }[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (!k?.startsWith(GUEST_RESULT)) continue;
      const result = read<StoredGuestResult | null>(store, k, null);
      if (result?.quiz?.id && Array.isArray(result.questions)) out.push({ quizId: k.slice(GUEST_RESULT.length), result });
    }
  } catch { /* ignore */ }
  return out.sort((a, b) => (b.result.submitted_at ?? '').localeCompare(a.result.submitted_at ?? ''));
}

// A guest who taps a Sign in link inside the site leaves a note here. Only a fresh note lets the guest results from this browser
// move to the account after sign-in. It lives in localStorage so it survives the email-confirmation link opening in a new tab.
const INTENT = 'guest-signin-intent';
export const SIGN_IN_WINDOW_HOURS = 3;
export const markSignInIntent = () => write(local(), INTENT, Date.now());
export const clearSignInIntent = () => { try { local()?.removeItem(INTENT); } catch { /* ignore */ } };
export const hasFreshSignInIntent = () => {
  const at = read<number | null>(local(), INTENT, null);
  return typeof at === 'number' && Date.now() - at >= 0 && Date.now() - at < SIGN_IN_WINDOW_HOURS * 3_600_000;
};
