'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { loadGuestResult, type StoredGuestResult } from '@/features/player/storage';
import { formatMarks } from '@/lib/format';

/** The start button for guests. A guest who already finished this quiz in this browser sees the result instead. */
export function GuestBegin({ quizId }: { quizId: string }) {
  const [kept, setKept] = useState<StoredGuestResult | null | undefined>(undefined);
  useEffect(() => setKept(loadGuestResult<StoredGuestResult>(quizId)), [quizId]);
  const big = 'inline-flex h-[52px] items-center justify-center rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand-dark';
  if (kept === undefined) return <div className="h-[52px]" aria-hidden />;
  if (kept) {
    return (
      <div className="flex flex-col gap-3">
        <p className="rounded-xl border border-note-line bg-note p-4 text-sm leading-relaxed">
          You have already attempted this quiz in this browser and scored <strong>{formatMarks(kept.score)} / {formatMarks(kept.max_score)}</strong>. Each quiz can be attempted once.
        </p>
        <Link href={`/results/guest?quiz=${quizId}`} className={big}>Review your answers</Link>
      </div>
    );
  }
  return <Link href={`/quiz/${quizId}/play`} prefetch={false} className={big}>Begin quiz</Link>;
}
