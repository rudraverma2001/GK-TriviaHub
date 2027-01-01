import Link from 'next/link';
import { after } from 'next/server';
import { SetActions } from '@/features/live/SetActions';
import { LIVE_QUESTIONS } from '@/features/live/types';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live rooms' };

type SetRow = { id: string; title: string; created_at: string; quiz_questions: { count: number }[] };
type RoomRow = { id: string; code: string; phase: string; created_at: string; contestant_id: string | null; set: { title: string } | null };

export default async function LivePage() {
  const supabase = await createClient();
  after(async () => { await supabase.rpc('cleanup_live_rooms'); }); // old unused rooms are tidied after the page is sent
  const [sets, rooms] = await Promise.all([
    supabase.from('quizzes').select('id, title, created_at, quiz_questions(count)').eq('kind', 'live_set').order('created_at', { ascending: false }),
    supabase.from('live_rooms').select('id, code, phase, created_at, contestant_id, set:quizzes(title)').order('created_at', { ascending: false }),
  ]);
  const roomList = (rooms.data ?? []) as unknown as RoomRow[];
  const inRoom = new Set((await supabase.from('live_rooms').select('set_id')).data?.map((r) => r.set_id as string) ?? []);
  const setList = ((sets.data ?? []) as unknown as SetRow[]).filter((s) => !inRoom.has(s.id));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold sm:text-[32px]">Live rooms</h1>
        <Link href="/admin/live/sets/new" className="inline-flex h-11 items-center rounded-[10px] bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-dark">+ New question set</Link>
      </div>

      <section aria-labelledby="rooms-h" className="flex flex-col gap-3">
        <h2 id="rooms-h" className="font-display text-xl font-bold">Rooms</h2>
        {roomList.length === 0
          ? <p className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-6 text-center text-muted">No rooms yet. Create one from a saved set below.</p>
          : roomList.map((r) => (
            <Link key={r.id} href={`/admin/live/rooms/${r.id}`} prefetch={false} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-line bg-white p-4 hover:border-brand">
              <span className="font-display text-xl font-bold tracking-widest text-brand">{r.code}</span>
              <span className="min-w-0 flex-1 break-words font-semibold">{r.set?.title}</span>
              <span className="text-sm text-muted">{r.phase === 'ended' ? 'Finished' : r.phase === 'lobby' ? (r.contestant_id ? 'Contestant waiting' : 'Waiting for contestant') : 'In play'} · {formatDate(r.created_at)}</span>
            </Link>
          ))}
      </section>

      <section aria-labelledby="sets-h" className="flex flex-col gap-3">
        <h2 id="sets-h" className="font-display text-xl font-bold">Question sets</h2>
        {setList.length === 0
          ? <p className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-6 text-center text-muted">No saved sets. A set is {LIVE_QUESTIONS} multiple-choice questions.</p>
          : setList.map((s) => {
            const n = s.quiz_questions[0]?.count ?? 0;
            return (
              <div key={s.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-0 flex-1 break-words font-semibold">{s.title}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${n === LIVE_QUESTIONS ? 'bg-[#dcfce7] text-good' : 'bg-[#fef3c7] text-[#92400e]'}`}>{n === LIVE_QUESTIONS ? `Saved · ${n}` : `Draft · ${n} of ${LIVE_QUESTIONS}`}</span>
                  <span className="text-xs text-muted">{formatDate(s.created_at)}</span>
                </div>
                <SetActions id={s.id} title={s.title} count={n} />
              </div>
            );
          })}
      </section>
    </div>
  );
}
