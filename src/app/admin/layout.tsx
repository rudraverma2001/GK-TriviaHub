import { redirect } from 'next/navigation';
import { AdminShell } from '@/features/admin/AdminShell';
import { getAdminInbox } from '@/lib/admin/inbox';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Everything under /admin is for admins only. The database enforces this too; this keeps others out of the screens.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  if (!auth.user) redirect('/sign-in');
  // The role check and the inbox counts are asked at the same time (the database also refuses non-admins on its own).
  const [{ data: profile }, inbox] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', auth.user.id).single(),
    getAdminInbox(supabase),
  ]);
  if (profile?.role !== 'admin') redirect('/');
  return <AdminShell openChallenges={inbox.openChallenges} unreadFeedback={inbox.unreadFeedback}>{children}</AdminShell>;
}
