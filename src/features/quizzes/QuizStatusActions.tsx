'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { QuizStatus } from './builder/model';

type Action = 'archive' | 'restore' | 'delete';

const COPY: Record<Action, { label: string; confirm: (title: string, attempts: number) => string; busy: string }> = {
  archive: { label: 'Archive', busy: 'Archiving…', confirm: () => 'Archive this quiz? It disappears from the home page, but learners keep their results. You can restore it any time.' },
  restore: { label: 'Restore', busy: 'Restoring…', confirm: () => 'Put this quiz back on the home page?' },
  delete: {
    label: 'Delete', busy: 'Deleting…',
    confirm: (title, attempts) => attempts > 0
      ? `Delete “${title}” for good? This also deletes ${attempts} stored result${attempts === 1 ? '' : 's'}. Archiving keeps them.`
      : `Delete “${title}” for good?`,
  },
};

/** Which actions make sense for a quiz in each state. */
export const ACTIONS_FOR: Record<QuizStatus, Action[]> = { draft: ['delete'], released: ['archive', 'delete'], archived: ['restore', 'delete'] };

/** Archive, restore and delete buttons with a confirmation step. Used on the quiz list and inside the builder. */
export function QuizStatusActions({ id, title, status, attempts, onDeleted }: {
  id: string; title: string; status: QuizStatus; attempts: number; onDeleted?: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: Action) {
    setBusy(true); setError('');
    const supabase = createClient();
    const { error: err } = action === 'delete'
      ? await supabase.from('quizzes').delete().eq('id', id)
      : await supabase.from('quizzes').update({ status: action === 'archive' ? 'archived' : 'released' }).eq('id', id);
    setBusy(false);
    if (err) { setError(err.message); return; }
    setPending(null);
    if (action === 'delete' && onDeleted) onDeleted(); else router.refresh();
  }

  if (!pending) {
    return (
      <>
        {ACTIONS_FOR[status].map((a) => (
          <button key={a} type="button" onClick={() => setPending(a)}
                  className={`h-9 rounded-lg border border-line-strong px-3 text-sm font-semibold hover:bg-cream ${a === 'delete' ? 'text-danger' : ''}`}>{COPY[a].label}</button>
        ))}
      </>
    );
  }
  return (
    <div role="alertdialog" aria-label={`Confirm ${COPY[pending].label.toLowerCase()}`} className="flex w-full flex-col gap-2 rounded-lg border border-[#f3d88a] bg-note p-3 text-sm">
      <p>{COPY[pending].confirm(title, attempts)}</p>
      {error && <p role="alert" className="font-medium text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => run(pending)}
                className={`h-9 rounded-lg px-3 font-semibold text-white disabled:opacity-60 ${pending === 'delete' ? 'bg-danger' : 'bg-brand'}`}>{busy ? COPY[pending].busy : `Yes, ${COPY[pending].label.toLowerCase()}`}</button>
        <button type="button" onClick={() => { setPending(null); setError(''); }} className="h-9 rounded-lg border border-line-strong bg-white px-3 font-semibold">Cancel</button>
      </div>
    </div>
  );
}
