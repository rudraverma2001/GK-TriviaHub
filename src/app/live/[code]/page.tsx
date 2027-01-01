import { redirect } from 'next/navigation';
import { LivePlay } from '@/features/live/LivePlay';
import { createClient, getAuthUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live room' };

export default async function LiveRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { data } = await getAuthUser(await createClient());
  if (!data.user) redirect(`/sign-in?next=/live/${encodeURIComponent(code)}`);
  return <LivePlay code={code.toUpperCase()} />;
}
