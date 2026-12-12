'use client';

import { useEffect, useState } from 'react';
import { SignInLink } from '@/components/layout/SignInLink';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';

/** Guests can look but not challenge: the button explains why and sends them to sign in, then back to this review. */
export function GuestChallengeButton({ quizId }: { quizId: string }) {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const back = `/results/guest?quiz=${quizId}`;

  // A signed-in person can reach this page when the guest result was not added to their account (it was too old).
  useEffect(() => { void createClient().auth.getUser().then(({ data }) => setSignedIn(!!data.user)); }, []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="h-9 rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold hover:bg-cream">Challenge this answer</button>
      {open && (
        <Modal title={signedIn ? 'Cannot challenge this result' : 'Sign in to challenge'} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-4">
            {signedIn ? (
              <>
                <h2 className="font-display text-2xl font-bold">This result is not on your account</h2>
                <p className="text-sm leading-relaxed">It was taken as a guest and was not added when you signed in, so it cannot be challenged. Challenges work on results saved to your account.</p>
                <div className="flex justify-end"><button type="button" onClick={() => setOpen(false)} className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white">OK</button></div>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-bold">Sign in to send a challenge</h2>
                <p className="text-sm leading-relaxed">
                  Challenges go from your account, so we can tell you the decision. Your answers from this quiz will be added to it if you finish signing in within 3 hours.
                </p>
                <div className="flex flex-wrap justify-end gap-2.5">
                  <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Not now</button>
                  <SignInLink href={`/sign-in?next=${encodeURIComponent(back)}`} className="inline-flex h-11 items-center rounded-[10px] bg-brand px-6 text-sm font-bold text-white hover:bg-brand-dark">Sign in</SignInLink>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
