'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { loadGuestResult } from '@/features/player/storage';
import type { Review } from '@/features/quizzes/types';
import { ReviewView } from './ReviewView';

export function GuestResult({ quizId }: { quizId: string }) {
  const [review, setReview] = useState<Review | null | undefined>(undefined);
  useEffect(() => setReview(loadGuestResult<Review>(quizId)), [quizId]);

  if (review === undefined) return <p className="text-muted">Loading…</p>;
  if (!review) {
    return (
      <div className="mx-auto flex max-w-[560px] flex-col gap-3 rounded-2xl border border-line bg-white p-8 text-center">
        <p>This result is no longer kept in this browser. If you signed in, it may already be on your account.</p>
        <Link href="/" className="font-semibold text-brand underline">Back to all quizzes</Link>
      </div>
    );
  }
  return <ReviewView review={review} userId={null} quizId={quizId} />;
}
