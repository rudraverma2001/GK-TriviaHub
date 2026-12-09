'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    await createClient().auth.signOut();
    router.push('/');
    router.refresh();
  }
  return (
    <button type="button" onClick={signOut} disabled={busy} className="rounded-lg px-3 py-2 text-sm font-medium text-[#c7c4f0] hover:bg-night-2 hover:text-white">
      {busy ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
