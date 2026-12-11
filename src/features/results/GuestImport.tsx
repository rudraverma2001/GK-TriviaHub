'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';
import { clearGuestResult, listGuestResults, type StoredGuestResult } from '@/features/player/storage';

const SNOOZE = 'guest-import-later';
/** Other parts of the page can ask for the prompt again (for example the guest "Challenge" button after signing in). */
export const OPEN_IMPORT_EVENT = 'gth:open-import';

type Found = { quizId: string; result: StoredGuestResult };

/**
 * Shown to a signed-in user who has quiz attempts kept in this browser from before they signed in.
 * "Add to my account" sends the answers to the server, which scores them again and saves them as normal results.
 */
export function GuestImport() {
  const router = useRouter();
  const [found, setFound] = useState<Found[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ added: number; skipped: number } | null>(null);
  const [error, setError] = useState('');

  const scan = useCallback((force: boolean) => {
    const list = listGuestResults();
    setFound(list);
    if (list.length === 0) return;
    let snoozed = false;
    try { snoozed = sessionStorage.getItem(SNOOZE) === '1'; } catch { /* ignore */ }
    if (force || !snoozed) setOpen(true);
  }, []);

  useEffect(() => {
    scan(false);
    const again = () => scan(true);
    window.addEventListener(OPEN_IMPORT_EVENT, again);
    return () => window.removeEventListener(OPEN_IMPORT_EVENT, again);
  }, [scan]);

  async function add() {
    setBusy(true); setError('');
    const items = found.map(({ quizId, result }) => ({
      quiz_id: quizId,
      submitted_at: result.submitted_at ?? null,
      answers: Object.fromEntries(result.questions.filter((q) => q.is_answered && q.your_answer).map((q) => [q.id, q.your_answer])),
    }));
    const { data, error: err } = await createClient().rpc('import_guest_attempts', { p_items: items });
    setBusy(false);
    if (err) { setError(err.message); return; }
    const res = data as { added: { quiz_id: string; attempt_id: string }[]; skipped: number };
    // Everything we sent is now either on the account or already there, so it is removed from this browser.
    found.forEach((f) => clearGuestResult(f.quizId));
    setFound([]);
    setDone({ added: res.added.length, skipped: res.skipped });
    // If a guest review page is open, move to the real saved result of that quiz.
    const here = new URL(window.location.href);
    const quiz = here.pathname === '/results/guest' ? here.searchParams.get('quiz') : null;
    const mine = res.added.find((a) => a.quiz_id === quiz);
    if (mine) router.replace(`/results/${mine.attempt_id}`); else router.refresh();
  }

  function later() {
    try { sessionStorage.setItem(SNOOZE, '1'); } catch { /* ignore */ }
    setOpen(false);
  }

  if (done) {
    return (
      <Modal title="Attempts added" onClose={() => setDone(null)}>
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-2xl font-bold">{done.added > 0 ? 'Added to your account' : 'Nothing new to add'}</h2>
          <p className="text-sm leading-relaxed">
            {done.added > 0 && <>{done.added} attempt{done.added === 1 ? ' is' : 's are'} now saved with your results. </>}
            {done.skipped > 0 && <>{done.skipped} {done.skipped === 1 ? 'was' : 'were'} left out because your account already has a result for {done.skipped === 1 ? 'that quiz' : 'those quizzes'}.</>}
          </p>
          <div className="flex justify-end"><button type="button" onClick={() => setDone(null)} className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white">OK</button></div>
        </div>
      </Modal>
    );
  }
  if (!open || found.length === 0) return null;
  return (
    <Modal title="Add your attempts" onClose={later}>
      <div className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-bold">Add your guest attempts?</h2>
        <p className="text-sm leading-relaxed">
          We found {found.length} quiz attempt{found.length === 1 ? '' : 's'} from this browser. Add {found.length === 1 ? 'it' : 'them'} to your account to keep the results, review the answers and send challenges.
        </p>
        <ul className="flex flex-col gap-1.5 text-sm">
          {found.slice(0, 6).map((f) => <li key={f.quizId} className="break-words rounded-lg bg-cream px-3 py-2 font-medium">{f.result.quiz.title}</li>)}
          {found.length > 6 && <li className="text-muted">and {found.length - 6} more</li>}
        </ul>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" disabled={busy} onClick={later} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Not now</button>
          <button type="button" disabled={busy} onClick={add} className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Adding…' : 'Add to my account'}</button>
        </div>
      </div>
    </Modal>
  );
}

