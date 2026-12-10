'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { purgeResolvedChallenges } from '@/lib/admin/purge';

export function ClearResolvedButton({ count }: { count: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function clear() {
    setBusy(true); setError('');
    const res = await purgeResolvedChallenges(createClient(), true);
    setBusy(false);
    if (res.error) setError(res.error); else router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button type="button" disabled={busy || count === 0} onClick={clear}
              className="h-10 rounded-lg border border-line-strong bg-white px-4 text-sm font-semibold text-danger hover:bg-cream disabled:opacity-50">
        {busy ? 'Clearing…' : `Clear resolved now (${count})`}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
