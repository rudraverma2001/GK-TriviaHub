'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { clearGuestResult, clearSignInIntent, hasFreshSignInIntent, listGuestResults } from '@/features/player/storage';

/**
 * Runs for a signed-in person. If they tapped a Sign in link inside the site (within the last 3 hours) while quiz results from
 * playing as a guest are kept in this browser, those results are added to the account, with no question asked.
 * The server scores the answers again. A quiz that already has a result on the account is skipped.
 */
export function GuestImport() {
  const router = useRouter();
  const ran = useRef(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const fresh = hasFreshSignInIntent();
    clearSignInIntent(); // one use only: it never carries over to a later sign-in
    const found = listGuestResults();
    if (!fresh || found.length === 0) return;

    const items = found.map(({ quizId, result }) => ({
      quiz_id: quizId,
      submitted_at: result.submitted_at ?? null,
      answers: Object.fromEntries(result.questions.filter((q) => q.is_answered && q.your_answer).map((q) => [q.id, q.your_answer])),
    }));
    void createClient().rpc('import_guest_attempts', { p_items: items }).then(({ data, error }) => {
      if (error) return; // the results stay in this browser; nothing is lost
      const res = data as { added: { quiz_id: string; attempt_id: string }[]; skipped: number };
      found.forEach((f) => clearGuestResult(f.quizId));
      if (res.added.length > 0) {
        setMessage(`We added ${res.added.length} quiz attempt${res.added.length === 1 ? '' : 's'} you took as a guest to your account.`);
        window.setTimeout(() => setMessage(''), 9000);
      }
      // If a guest review page is open, move to the real saved result of that quiz.
      const here = new URL(window.location.href);
      const quiz = here.pathname === '/results/guest' ? here.searchParams.get('quiz') : null;
      const mine = res.added.find((a) => a.quiz_id === quiz);
      if (mine) router.replace(`/results/${mine.attempt_id}`); else router.refresh();
    });
  }, [router]);

  if (!message) return null;
  return (
    <div role="status" className="calm-fade fixed inset-x-0 bottom-5 z-50 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-xl bg-night px-4 py-3 text-sm font-medium text-white shadow-lg">
      <span className="flex-1">{message}</span>
      <button type="button" onClick={() => setMessage('')} aria-label="Close message" className="flex size-7 flex-none items-center justify-center rounded-lg hover:bg-white/10">✕</button>
    </div>
  );
}
