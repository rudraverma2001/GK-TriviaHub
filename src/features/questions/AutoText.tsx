'use client';

import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react';

/** A text box that grows with what is typed, so long text is never cut off. */
export function AutoText({ value, className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} rows={1} value={value} {...rest}
                   className={`w-full resize-none overflow-hidden rounded-[10px] border border-line-strong bg-white px-3 py-2.5 text-[15px] leading-relaxed ${className}`} />;
}
