'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/PasswordField';
import { createClient } from '@/lib/supabase/client';

export default function ResetPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters.');
    const { error } = await createClient().auth.updateUser({ password });
    if (error) setError(error.message);
    else router.push('/');
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <form onSubmit={submit} className="flex w-full max-w-[420px] flex-col gap-5">
        <h1 className="font-display text-3xl font-bold">Choose a new password</h1>
        <PasswordField id="pw" label="New password" autoComplete="new-password" required
               value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit">Save password</Button>
      </form>
    </main>
  );
}
