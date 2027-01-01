import { SignInLink } from '@/components/layout/SignInLink';
import Link from 'next/link';
import { SITE_NAME } from '@/lib/env';
import { initials } from '@/lib/format';
import { getAdminInbox } from '@/lib/admin/inbox';
import { createClient, getAuthUser } from '@/lib/supabase/server';
import { NavLinks } from './NavLinks';
import { SignOutButton } from './UserMenu';
import { LogoMark } from '@/components/brand/Logo';

export async function AppHeader() {
  const supabase = await createClient();
  const { data } = await getAuthUser(supabase);
  let name = '';
  let isAdmin = false;
  let canRooms = false;
  let newDecisions = 0;
  let adminAlerts = 0;
  if (data.user) {
    const [{ data: profile }, notices] = await Promise.all([
      supabase.from('profiles').select('display_name, role, can_join_rooms').eq('id', data.user.id).single(),
      supabase.from('challenge_notices').select('id', { count: 'exact', head: true }).is('seen_at', null),
    ]);
    newDecisions = notices.count ?? 0;
    name = profile?.display_name || data.user.email || 'You';
    isAdmin = profile?.role === 'admin';
    canRooms = !!profile?.can_join_rooms;
    if (isAdmin) adminAlerts = (await getAdminInbox(supabase)).total;
  }

  return (
    <header className="bg-night text-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/" className="flex items-center gap-2.5 py-1">
            <LogoMark />
            <span className="font-display text-lg font-semibold">{SITE_NAME}</span>
          </Link>
          <NavLinks newDecisions={newDecisions} />
        </div>
        <div className="flex items-center gap-2">
          {data.user ? (
            <>
              {canRooms && (
                <Link href="/live" className="rounded-lg border border-white/30 px-3 py-1.5 text-sm font-semibold hover:bg-night-2">Join live room</Link>
              )}
              {isAdmin && (
                <Link href="/admin" className="flex items-center gap-1.5 rounded-lg bg-gold px-3 py-1.5 text-sm font-bold text-ink hover:opacity-90"
                      aria-label={adminAlerts > 0 ? `Admin, ${adminAlerts} waiting for you` : 'Admin'}>
                  Admin
                  {adminAlerts > 0 && <span className="min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-white">{adminAlerts}</span>}
                </Link>
              )}
              <Link href="/account" className="flex items-center gap-2 rounded-lg p-1 hover:bg-night-2" title="Your account">
                <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-gold text-[13px] font-bold text-ink">{initials(name)}</span>
                <span className="hidden text-sm font-medium sm:inline">{name}</span>
              </Link>
              <SignOutButton />
            </>
          ) : (
            <SignInLink className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold hover:bg-brand-dark">Sign in</SignInLink>
          )}
        </div>
      </div>
    </header>
  );
}
