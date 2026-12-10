import { redirect } from 'next/navigation';
import { AdminShell } from '@/features/admin/AdminShell';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Everything under /admin is for admins only. The database enforces this too; this keeps others out of the screens.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: auth } = await getAuthUser(supabase);
  if (!auth.user) redirect('/sign-in');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', auth.user.id).single();
  if (profile?.role !== 'admin') redirect('/');
  const { count } = await supabase.from('challenges').select('id', { count: 'exact', head: true }).eq('status', 'open');
  return <AdminShell openChallenges={count ?? 0}>{children}</AdminShell>;
}
