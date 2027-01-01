'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function JoinForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { data, error } = await createClient().rpc('live_join', { p_code: code });
    if (error) { setErr(error.message); setBusy(false); return; }
    router.push(`/live/${data as string}`);
  }

  return (
    <form onSubmit={join} className="mx-auto max-w-sm rounded-2xl border border-line bg-white p-6 text-center shadow-sm">
      <h1 className="font-display text-2xl font-bold">Join a live room</h1>
      <p className="mt-2 text-sm text-muted">Type the 6-letter code the quiz master gave you.</p>
      <label htmlFor="room-code" className="sr-only">Room code</label>
      <input id="room-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
             autoComplete="off" autoCapitalize="characters" inputMode="text" placeholder="ABC123"
             className="mt-5 w-full rounded-xl border-2 border-line px-4 py-3 text-center font-display text-2xl font-bold tracking-[0.3em] focus:border-brand focus:outline-none" />
      {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
      <button type="submit" disabled={code.length < 6 || busy} className="mt-5 w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Joining…' : 'Join'}</button>
    </form>
  );
}
