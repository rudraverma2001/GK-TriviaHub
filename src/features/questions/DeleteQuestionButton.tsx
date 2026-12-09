'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { imagePathsIn, removeImages } from './images';

export function DeleteQuestionButton({ id, used }: { id: string; used: number }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setBusy(true); setError('');
    const supabase = createClient();
    const [{ data: q }, { data: a }] = await Promise.all([
      supabase.from('questions').select('image_path, body').eq('id', id).maybeSingle(),
      supabase.from('question_answers').select('explanation').eq('question_id', id).maybeSingle(),
    ]);
    const { error: err } = await supabase.from('questions').delete().eq('id', id);
    if (err) {
      setBusy(false);
      setError(err.code === '23503' || err.code === 'P0001' || /violates|used|quiz/i.test(err.message)
        ? 'This question is in a quiz, so it can\'t be deleted. Remove it from the quiz first.' : err.message);
      return;
    }
    await removeImages([q?.image_path ?? '', ...imagePathsIn(q?.body), ...imagePathsIn(a?.explanation)]);
    setConfirm(false); setBusy(false); router.refresh();
  }

  if (!confirm) {
    return <button type="button" onClick={() => setConfirm(true)} className="h-9 rounded-lg border border-line-strong px-3 text-sm font-semibold text-danger hover:bg-cream">Delete</button>;
  }
  return (
    <div role="alertdialog" aria-label="Confirm delete" className="flex w-full flex-col gap-2 rounded-lg border border-[#fecdd3] bg-[#fff1f2] p-3 text-sm">
      <p>Delete this question for good?{used > 0 ? ' It is used in a quiz, so this may be refused.' : ''}</p>
      {error && <p role="alert" className="font-medium text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={remove} className="h-9 rounded-lg bg-danger px-3 font-semibold text-white disabled:opacity-60">{busy ? 'Deleting…' : 'Yes, delete'}</button>
        <button type="button" onClick={() => { setConfirm(false); setError(''); }} className="h-9 rounded-lg border border-line-strong bg-white px-3 font-semibold">Keep</button>
      </div>
    </div>
  );
}
