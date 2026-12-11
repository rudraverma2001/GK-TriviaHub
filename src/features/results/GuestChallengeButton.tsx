'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';
import { OPEN_IMPORT_EVENT } from './GuestImport';

/** Guests can look but not challenge: the button explains why and sends them to sign in, then back to this review. */
export function GuestChallengeButton({ quizId }: { quizId: string }) {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const back = `/results/guest?quiz=${quizId}`;

  // A signed-in person can reach this page too, when they chose "Not now" on adding their guest attempts.
  useEffect(() => { void createClient().auth.getUser().then(({ data }) => setSignedIn(!!data.user)); }, []);

  function click() {
    if (signedIn) window.dispatchEvent(new Event(OPEN_IMPORT_EVENT)); else setOpen(true);
  }
  return (
    <>
      <button type="button" onClick={click} className="h-9 rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold hover:bg-cream">Challenge this answer</button>
      {open && (
        <Modal title="Sign in to challenge" onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Sign in to send a challenge</h2>
            <p className="text-sm leading-relaxed">
              Challenges go from your account, so we can tell you the decision. Your answers from this quiz will be saved to it.
            </p>
            <div className="flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Not now</button>
              <Link href={`/sign-in?next=${encodeURIComponent(back)}`} className="inline-flex h-11 items-center rounded-[10px] bg-brand px-6 text-sm font-bold text-white hover:bg-brand-dark">Sign in</Link>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
