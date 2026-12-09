'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** A centred dialog: closes with Escape, keeps focus inside, and locks the page behind it. */
export function Modal({ title, onClose, children, wide, dismissable = true }: {
  title: string; onClose: () => void; children: ReactNode; wide?: boolean; dismissable?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const scrollY = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissable) onClose();
      if (e.key !== 'Tab' || !box.current) return;
      const items = box.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])');
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = scrollY; previous?.focus(); };
  }, [onClose, dismissable]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-3 sm:p-6" onMouseDown={(e) => { if (dismissable && e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
           className={`my-auto w-full rounded-2xl bg-cream p-4 shadow-2xl outline-none sm:p-6 ${wide ? 'max-w-4xl' : 'max-w-lg'}`}>
        {children}
      </div>
    </div>
  );
}
