'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clearGuestCookie, setGuestCookie } from '@/lib/guest';
import { useState } from 'react';
import { GoogleIcon } from '@/components/icons/GoogleIcon';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { PasswordField } from '@/components/ui/PasswordField';
import { createClient } from '@/lib/supabase/client';

type Mode = 'signin' | 'signup';

export function SignInForm({ initialError, initialInfo }: { initialError?: string; initialInfo?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ?? '');
  const [info, setInfo] = useState(initialInfo ?? '');

  const origin = () => window.location.origin;

  async function withGoogle() {
    setError('');
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${origin()}/auth/callback` },
    });
    if (error) setError(error.message);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (mode === 'signup' && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for the password.');
      return;
    }
    setBusy(true);
    const supabase = createClient();
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError('That email and password did not match.');
      else {
        clearGuestCookie();
        router.push('/');
        router.refresh();
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${origin()}/auth/callback`, data: { full_name: name.trim() } },
      });
      if (error) setError(error.message);
      else if (data.session) {
        clearGuestCookie();
        router.push('/');
        router.refresh();
      } else setInfo('Check your email for a link to confirm your account.');
    }
    setBusy(false);
  }

  async function forgot() {
    setError('');
    setInfo('');
    if (!email) {
      setError('Type your email above first.');
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin()}/auth/callback?next=/auth/reset`,
    });
    if (error) setError(error.message);
    else setInfo('If that email has an account, a reset link is on its way.');
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => setMode(m)}
      className={`h-10 flex-1 rounded-[9px] text-sm ${
        mode === m ? 'bg-white font-semibold shadow-sm' : 'font-medium text-muted'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-[30px] font-bold">{mode === 'signin' ? 'Sign in' : 'Create account'}</h2>
        <p className="text-[15px] text-muted">Pick up where you left off, or create an account to start.</p>
      </div>

      <div role="tablist" className="flex gap-1 rounded-xl bg-[#ecebf3] p-1">
        {tab('signin', 'Sign in')}
        {tab('signup', 'Create account')}
      </div>

      <Button type="button" variant="secondary" onClick={withGoogle}>
        <GoogleIcon />
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-[13px] text-muted">
        <div className="h-px flex-1 bg-line" />
        <span>or use email</span>
        <div className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={submit} className="flex flex-col gap-5">
        {mode === 'signup' && (
          <Field id="name" label="Your name" type="text" autoComplete="name" required maxLength={60} placeholder="How should we show your name?"
                 value={name} onChange={(e) => setName(e.target.value)} />
        )}
        <Field id="email" label="Email" type="email" autoComplete="email" required placeholder="you@example.com"
               value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField id="password" label="Password" required placeholder="At least 8 characters"
               autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
               value={password} onChange={(e) => setPassword(e.target.value)} />
        {mode === 'signin' && (
          <div className="-mt-2 flex justify-end text-sm">
            <button type="button" onClick={forgot} className="text-brand underline">Forgot password?</button>
          </div>
        )}
        <div role="status" aria-live="polite" className="flex flex-col gap-2">
          {error && <p className="rounded-lg bg-[#fde2e4] px-3 py-2 text-sm text-danger">{error}</p>}
          {info && <p className="rounded-lg border border-note-line bg-note px-3 py-2 text-sm">{info}</p>}
        </div>
        <Button type="submit" disabled={busy}>{mode === 'signin' ? 'Sign in' : 'Create account'}</Button>
      </form>

      <div className="flex flex-col items-center gap-2 pt-1">
        <Button type="button" variant="dashed" className="h-[46px]" onClick={() => { setGuestCookie(); router.push('/'); }}>Continue as guest</Button>
        <span className="text-center text-[13px] text-muted">
          Guests can take quizzes. Attempt history isn&apos;t kept, and guests can&apos;t challenge answers or send feedback.
        </span>
      </div>
    </div>
  );
}
