import Link from 'next/link';
import { SITE_NAME } from '@/lib/env';
import { initials } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { NavLinks } from './NavLinks';
import { SignOutButton } from './UserMenu';

export async function AppHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  let name = '';
  if (data.user) {
    const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', data.user.id).single();
    name = profile?.display_name || data.user.email || 'You';
  }

  return (
    <header className="bg-night text-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/" className="flex items-center gap-2.5">
            <span aria-hidden className="flex size-[34px] items-center justify-center rounded-[10px] bg-gold font-display text-lg font-bold text-ink">G</span>
            <span className="font-display text-lg font-semibold">{SITE_NAME}</span>
          </Link>
          <NavLinks />
        </div>
        <div className="flex items-center gap-2">
          {data.user ? (
            <>
              <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-gold text-[13px] font-bold text-ink">{initials(name)}</span>
              <span className="hidden text-sm font-medium sm:inline">{name}</span>
              <SignOutButton />
            </>
          ) : (
            <Link href="/sign-in" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold hover:bg-brand-dark">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
