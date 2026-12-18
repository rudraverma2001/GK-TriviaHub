'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

/** A thin bar at the top that starts the moment a link is pressed and ends when the next page arrives, so a slow server never feels like "nothing happened". */
export function NavProgress() {
  const [busy, setBusy] = useState(false);
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => { setBusy(false); }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return; // same page, or only a #section
      setBusy(true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Safety net: never leave the bar running if a page fails to load.
  useEffect(() => {
    if (!busy) return;
    const t = window.setTimeout(() => setBusy(false), 20000);
    return () => window.clearTimeout(t);
  }, [busy]);

  if (!busy) return null;
  return <div role="progressbar" aria-label="Loading page" className="nav-progress" />;
}
