import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient, getAuthUser } from '@/lib/supabase/server';
import { SITE_NAME } from '@/lib/env';
import { SignInForm } from '@/features/auth/SignInForm';
import { LogoMark } from '@/components/brand/Logo';

export const metadata: Metadata = { title: 'Sign in' };

const sample = [
  { l: 'A', t: 'Athens', on: true },
  { l: 'B', t: 'Paris' },
  { l: 'C', t: 'Rome' },
  { l: 'D', t: 'London' },
];

export const dynamic = 'force-dynamic';

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; next?: string }> }) {
  const { data: auth } = await getAuthUser(await createClient());
  const { error, notice, next } = await searchParams;
  // Where to go after signing in (only places on this site).
  const after = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
  if (auth.user) redirect(after);
  return (
    <main className="flex min-h-screen flex-wrap bg-cream">
      <section className="hidden min-w-0 flex-[1_1_480px] flex-col justify-between gap-12 bg-night p-14 text-white lg:flex">
        <div className="flex items-center gap-3">
          <LogoMark size={40} />
          <span className="font-display text-xl font-semibold">{SITE_NAME}</span>
        </div>
        <div className="flex max-w-[520px] flex-col gap-5">
          <h1 className="font-display text-5xl font-bold leading-[1.1]">Quiz night, any night.</h1>
          <p className="text-lg leading-relaxed text-[#c7c4f0]">
            Hand-picked questions from your quiz master. One question at a time, lock your answer, and see how you did.
          </p>
        </div>
        <div aria-hidden className="flex max-w-[460px] flex-col gap-3.5 rounded-2xl bg-white p-5 text-ink">
          <div className="flex justify-between text-[13px] text-muted">
            <span>Question 7 of 20</span>
            <span className="font-semibold text-night-2">+2 / −0.5</span>
          </div>
          <div className="font-display text-lg font-semibold leading-snug">
            Which city hosted the first modern Olympic Games in 1896?
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {sample.map((o) => (
              <div key={o.l} className={`flex overflow-hidden rounded-xl border-2 ${o.on ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`}>
                <div className={`flex w-[38px] flex-none items-center justify-center text-sm font-bold ${o.on ? 'bg-brand text-white' : 'bg-[#ecebf3] text-[#3b3a55]'}`}>{o.l}</div>
                <div className="px-3 py-[11px] text-[15px]">{o.t}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="flex min-w-0 flex-[1_1_480px] flex-col items-center justify-center gap-8 px-6 py-12">
        <div className="flex items-center gap-3 lg:hidden">
          <LogoMark size={40} tone="night" />
          <span className="font-display text-xl font-semibold">{SITE_NAME}</span>
        </div>
        <SignInForm next={after}
          initialError={error ? 'That link has expired or was already used. Sign in below, or use “Forgot password?”.' : undefined}
          initialInfo={notice === 'confirmed' ? 'If you just confirmed your email, you are all set. Please sign in below.' : undefined}
        />
      </section>
    </main>
  );
}
