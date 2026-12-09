'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { createClient } from '@/lib/supabase/client';

export function AccountForm({ userId, name, email }: { userId: string; name: string; email: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = value.trim();
    if (!clean) { setError('Please enter a name.'); setState('error'); return; }
    setState('saving');
    const { error } = await createClient().from('profiles').update({ display_name: clean }).eq('id', userId);
    if (error) { setError(error.message); setState('error'); return; }
    setState('saved');
    router.refresh();
  }

  return (
    <form onSubmit={save} className="flex max-w-[460px] flex-col gap-5 rounded-2xl border border-line bg-white p-6">
      <Field id="display-name" label="Your name" value={value} maxLength={60} required
             onChange={(e) => { setValue(e.target.value); setState('idle'); }} />
      <p className="text-sm text-muted">Signed in as {email}</p>
      <div role="status" aria-live="polite">
        {state === 'saved' && <p className="text-sm text-good">Saved.</p>}
        {state === 'error' && <p className="text-sm text-danger">{error}</p>}
      </div>
      <Button type="submit" disabled={state === 'saving'} className="w-fit px-8">Save</Button>
    </form>
  );
}
