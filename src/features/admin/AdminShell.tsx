'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SITE_NAME } from '@/lib/env';
import { LogoMark } from '@/components/brand/Logo';

const NAV = [
  { href: '/admin/quizzes', label: 'Quizzes' },
  { href: '/admin/live', label: 'Live rooms' },
  { href: '/admin/questions', label: 'Question bank' },
  { href: '/admin/challenges', label: 'Challenges' },
  { href: '/admin/feedback', label: 'Feedback' },
  { href: '/admin/insights', label: 'Insights' },
  { href: '/admin/categories', label: 'Categories & tags' },
];

export function AdminShell({ children, openChallenges = 0, unreadFeedback = 0 }: { children: React.ReactNode; openChallenges?: number; unreadFeedback?: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => setTarget(null), [path]);
  const shown = target ?? path;

  const badges: Record<string, number> = { '/admin/challenges': openChallenges, '/admin/feedback': unreadFeedback };
  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {NAV.map((n) => {
        const on = shown.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} onClick={() => { setOpen(false); setTarget(n.href); }} aria-current={on ? 'page' : undefined}
                className={`flex items-center justify-between rounded-[10px] px-3 py-[11px] text-sm font-semibold ${on ? 'bg-brand-soft text-night' : 'text-[#c7c4f0] hover:bg-night-2'}`}>
            {n.label}
            {badges[n.href] > 0 && (
              <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink" aria-label={`${badges[n.href]} waiting`}>{badges[n.href]}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <header className="flex items-center gap-3 bg-night px-4 py-3 text-white lg:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Menu"
                className="flex size-10 items-center justify-center rounded-lg hover:bg-night-2">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <Link href="/" className="py-2 font-display text-base font-semibold hover:underline">{SITE_NAME}</Link>
        <span className="ml-auto rounded-md bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">ADMIN</span>
      </header>
      {open && <div className="bg-night px-4 pb-4 lg:hidden">{nav}</div>}

      <a href="#main" className="skip-link">Skip to main content</a>
      <aside className="hidden w-60 flex-none flex-col gap-7 bg-night px-4 py-6 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5 rounded-lg px-2 hover:opacity-90" title="Go to the home page">
          <LogoMark />
          <span className="font-display text-base font-semibold leading-tight">{SITE_NAME}</span>
        </Link>
        <span className="mx-2 w-fit rounded-md bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">ADMIN</span>
        {nav}
        <Link href="/" className="mt-auto rounded-lg px-3 py-2 text-sm text-[#c7c4f0] hover:bg-night-2">&larr; View the site</Link>
      </aside>

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none px-4 py-6 sm:px-8 sm:py-9">{children}</main>
    </div>
  );
}
