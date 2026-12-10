import { redirect } from 'next/navigation';
import { AccountForm } from '@/features/account/AccountForm';
import { DeleteAccount } from '@/features/account/DeleteAccount';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account' };

export default async function AccountPage() {
  const supabase = await createClient();
  const { data } = await getAuthUser(supabase);
  if (!data.user) redirect('/sign-in');
  const { data: profile } = await supabase.from('profiles').select('display_name').eq('id', data.user.id).single();
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-6">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Account</h1>
      <AccountForm userId={data.user.id} name={profile?.display_name ?? ''} email={data.user.email ?? ''} />
      <DeleteAccount />
    </div>
  );
}
