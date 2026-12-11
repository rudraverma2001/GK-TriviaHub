import { AppHeader } from '@/components/layout/AppHeader';
import { GuestImport } from '@/features/results/GuestImport';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const { data } = await getAuthUser(await createClient());
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <div className="calm-fade mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</div>
      {data.user && <GuestImport />}
    </div>
  );
}
