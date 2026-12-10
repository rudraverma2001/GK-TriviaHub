'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import { DECISION } from './types';

export type Notice = {
  id: string; quiz_title: string; question_snippet: string; decision: 'accepted' | 'rejected';
  admin_comment: string | null; created_at: string; seen_at: string | null; purge_at: string | null;
};

/** Shows decisions. The first time they are shown they are marked as seen, which starts their 24 hour countdown. */
export function NoticeList({ notices }: { notices: Notice[] }) {
  const router = useRouter();
  const marked = useRef(false);
  const unseen = notices.some((n) => !n.seen_at);

  useEffect(() => {
    if (!unseen || marked.current) return;
    marked.current = true;
    createClient().rpc('mark_notices_seen').then(({ error }) => { if (!error) router.refresh(); });
  }, [unseen, router]);

  if (notices.length === 0) return <p className="rounded-xl border border-dashed border-[#9c9ab8] bg-white p-5 text-sm text-muted">No decisions yet.</p>;
  return (
    <>
      {notices.map((n) => {
        const isNew = !n.seen_at;
        return (
          <article key={n.id} className={`flex flex-col gap-1.5 rounded-2xl border bg-white p-4 ${isNew ? 'border-alert' : 'border-line'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-words text-xs font-bold uppercase tracking-wide text-muted">{n.quiz_title}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${DECISION[n.decision].chip}`}>{DECISION[n.decision].label}</span>
              {isNew && <span className="rounded-full bg-alert px-2 py-0.5 text-[11px] font-bold text-white">NEW</span>}
              <span className="ml-auto text-xs text-muted">Decided {formatDate(n.created_at)}</span>
            </div>
            <p className="whitespace-pre-wrap break-words font-semibold">{n.question_snippet}</p>
            {n.admin_comment && <p className="break-words text-sm"><span className="font-semibold">Quiz master:</span> {n.admin_comment}</p>}
          </article>
        );
      })}
    </>
  );
}
