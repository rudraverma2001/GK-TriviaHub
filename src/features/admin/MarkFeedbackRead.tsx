'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Opening the Feedback page counts as reading it: clears the unread dot, then refreshes the badges. */
export function MarkFeedbackRead({ ids }: { ids: string[] }) {
  const router = useRouter();
  useEffect(() => {
    if (!ids.length) return;
    createClient().rpc('mark_feedback_read', { p_ids: ids }).then(({ error }) => { if (!error) router.refresh(); });
  }, [ids, router]);
  return null;
}
