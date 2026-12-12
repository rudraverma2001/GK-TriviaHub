'use client';

import { useEffect, useState } from 'react';
import { hasFreshSignInIntent, listGuestResults, SIGN_IN_WINDOW_HOURS } from '@/features/player/storage';

/** On the sign-in page: tells a guest with results in this browser that those results will follow them to the account. */
export function GuestSignInHint() {
  const [count, setCount] = useState(0);
  useEffect(() => { setCount(hasFreshSignInIntent() ? listGuestResults().length : 0); }, []);
  if (count === 0) return null;
  return (
    <p role="note" className="rounded-xl border border-note-line bg-note p-3 text-sm leading-relaxed">
      Your {count === 1 ? 'quiz result' : `${count} quiz results`} from this browser will be added to your account when you sign in or sign up.
      This works for {SIGN_IN_WINDOW_HOURS} hours after you tapped Sign in.
    </p>
  );
}
