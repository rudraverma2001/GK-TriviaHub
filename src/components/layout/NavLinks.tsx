'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/rules', label: 'Rules' },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-1.5">
      {NAV.map((n) => {
        const on = n.href === '/' ? path === '/' || path.startsWith('/quiz') || path.startsWith('/results') : path.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined}
                className={`rounded-lg px-3.5 py-2 text-sm ${on ? 'bg-brand font-semibold text-white' : 'text-[#c7c4f0] hover:bg-night-2'}`}>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
