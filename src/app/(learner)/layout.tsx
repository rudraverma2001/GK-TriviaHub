import { AppHeader } from '@/components/layout/AppHeader';
import { GuestImport } from '@/features/results/GuestImport';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export default async function LearnerLayout({ children }: { children: React.ReactNode }) {
  const { data } = await getAuthUser(await createClient());
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="skip-link">Skip to main content</a>
      <AppHeader />
      <main id="main" tabIndex={-1} className="calm-fade mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 outline-none sm:px-8 sm:py-10">{children}</main>
      {data.user && <GuestImport />}
    </div>
  );
}
