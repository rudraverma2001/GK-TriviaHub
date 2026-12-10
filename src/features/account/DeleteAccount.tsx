'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { PROOF_BUCKET } from '@/features/challenges/proofs';
import { clearGuestCookie } from '@/lib/guest';
import { createClient } from '@/lib/supabase/client';

const CONFIRM_WORD = 'DELETE';

/** "Delete my account and data": removes proof files first (only Storage can), then the account; the database removes the rest. */
export function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setBusy(true); setError('');
    const supabase = createClient();
    const { data: files } = await supabase.from('challenge_files').select('path');
    const paths = (files ?? []).map((f) => f.path as string);
    if (paths.length) await supabase.storage.from(PROOF_BUCKET).remove(paths);
    const { error: rpcError } = await supabase.rpc('delete_my_account');
    if (rpcError) { setError(rpcError.message); setBusy(false); return; }
    await supabase.auth.signOut();
    clearGuestCookie();
    router.push('/sign-in');
    router.refresh();
  }

  return (
    <section className="flex max-w-[460px] flex-col gap-3 rounded-2xl border border-[#f3b4bd] bg-white p-6">
      <h2 className="font-display text-xl font-semibold text-danger">Delete my account and data</h2>
      <p className="text-sm leading-relaxed text-muted">
        This removes your account, your saved results, your votes, feedback, challenges and everything else stored about you. It cannot be undone.
      </p>
      <Button variant="secondary" onClick={() => { setOpen(true); setTyped(''); setError(''); }} className="h-10 w-fit px-5 text-sm text-danger">Delete my account…</Button>

      {open && (
        <Modal title="Delete my account" onClose={() => !busy && setOpen(false)} dismissable={!busy}>
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Delete your account?</h2>
            <p className="text-sm leading-relaxed">Everything stored about you will be deleted for good. To confirm, type <strong>{CONFIRM_WORD}</strong> below.</p>
            <input aria-label={`Type ${CONFIRM_WORD} to confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus
                   className="h-11 rounded-[10px] border border-line-strong bg-white px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/30" />
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy} className="h-10 w-auto px-5 text-sm">Cancel</Button>
              <Button onClick={remove} disabled={busy || typed.trim() !== CONFIRM_WORD} className="h-10 w-auto bg-danger px-5 text-sm hover:opacity-90">
                {busy ? 'Deleting…' : 'Delete everything'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
