import { notFound } from 'next/navigation';
import { HostConsole } from '@/features/live/HostConsole';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live room' };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return <HostConsole roomId={id} />;
}
