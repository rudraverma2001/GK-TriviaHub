'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { markSignInIntent } from '@/features/player/storage';

/** Every Sign in link inside the site. Tapping it notes that the guest chose to sign in, so their guest results can follow them to the account. */
export function SignInLink({ href = '/sign-in', className, children }: { href?: string; className?: string; children: ReactNode }) {
  return <Link href={href} onClick={markSignInIntent} className={className}>{children}</Link>;
}
