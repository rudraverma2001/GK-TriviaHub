import { GuestResult } from '@/features/results/GuestResult';

export const metadata = { title: 'Results' };

export default async function GuestResultsPage({ searchParams }: { searchParams: Promise<{ quiz?: string }> }) {
  const { quiz } = await searchParams;
  return <GuestResult quizId={quiz ?? ''} />;
}
