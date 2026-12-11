'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Pick mode of the question bank: puts one question into the draft quiz straight away. */
export function AddToQuizButton({ quizId, questionId, added }: { quizId: string; questionId: string; added: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(added);

  async function add() {
    setBusy(true); setError('');
    const { error: err } = await createClient().rpc('add_question_to_quiz', { p_quiz_id: quizId, p_question_id: questionId });
    setBusy(false);
    if (err) { setError(err.message); return; }
    setDone(true); router.refresh();
  }

  if (done) return <span className="inline-flex h-9 items-center rounded-lg bg-[#dcfce7] px-4 text-sm font-semibold text-good">Added ✓</span>;
  return (
    <>
      <button type="button" disabled={busy} onClick={add} className="h-9 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? 'Adding…' : 'Add'}</button>
      {error && <span role="alert" className="text-sm font-medium text-danger">{error}</span>}
    </>
  );
}
