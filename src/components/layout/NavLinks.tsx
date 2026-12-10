'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/challenges', label: 'Challenges' },
  { href: '/feedback', label: 'Feedback' },
  { href: '/rules', label: 'Rules' },
];

/** `newDecisions` is how many challenge decisions the learner has not opened yet. */
export function NavLinks({ newDecisions = 0 }: { newDecisions?: number }) {
  const path = usePathname();
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => setTarget(null), [path]);
  const shown = target ?? path; // highlight the tab right when it is clicked
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-1.5">
      {NAV.map((n) => {
        const on = n.href === '/' ? shown === '/' || shown.startsWith('/quiz') || shown.startsWith('/results') : shown.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} onClick={() => setTarget(n.href)} aria-current={on ? 'page' : undefined}
                className={`rounded-lg px-3.5 py-2 text-sm ${on ? 'bg-brand font-semibold text-white' : 'text-[#c7c4f0] hover:bg-night-2'}`}>
            {n.label}
            {n.href === '/challenges' && newDecisions > 0 && (
              <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-ink" aria-label={`${newDecisions} new decision${newDecisions === 1 ? '' : 's'}`}>{newDecisions}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
