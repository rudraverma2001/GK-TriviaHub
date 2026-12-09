'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    await createClient().auth.signOut();
    router.push('/');
    router.refresh();
  }
  return (
    <button type="button" onClick={signOut} className="rounded-lg px-3 py-2 text-sm font-medium text-[#c7c4f0] hover:bg-night-2 hover:text-white">
      Sign out
    </button>
  );
}
