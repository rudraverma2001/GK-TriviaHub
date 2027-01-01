import { redirect } from 'next/navigation';
import { JoinForm } from '@/features/live/JoinForm';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Join a live room' };

export default async function LiveEntryPage() {
  const supabase = await createClient();
  const { data } = await getAuthUser(supabase);
  if (!data.user) redirect('/sign-in?next=/live');
  const { data: profile } = await supabase.from('profiles').select('role, can_join_rooms').eq('id', data.user.id).single();
  if (!profile?.can_join_rooms && profile?.role !== 'admin') {
    return <p className="mx-auto max-w-md rounded-2xl border border-line bg-white p-6 text-center text-muted">Live rooms are by invitation. Ask the quiz master to give you access.</p>;
  }
  return <JoinForm />;
}
