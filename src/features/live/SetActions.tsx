'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { cleanupOrphans } from '@/features/questions/images';
import { createClient } from '@/lib/supabase/client';
import { CHECKPOINTS, DEFAULT_POINTS, LIFELINES, LIVE_QUESTIONS, formatPoints, type Lifeline } from './types';

const btn = 'inline-flex h-10 items-center rounded-[10px] border border-line-strong bg-white px-4 text-sm font-semibold disabled:opacity-50';

/** Buttons on one saved set: open, duplicate, delete, and start a room from it. */
export function SetActions({ id, title, count }: { id: string; title: string; count: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [setup, setSetup] = useState(false);
  const ready = count === LIVE_QUESTIONS;

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>, after?: () => void) {
    setBusy(true); setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) { setMsg(error.message); return; }
    after?.(); router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`/admin/live/sets/${id}`} className={btn}>Open</Link>
      <button type="button" disabled={busy} className={btn}
              onClick={() => void run(() => createClient().rpc('duplicate_live_set', { p_id: id }))}>Duplicate</button>
      <button type="button" disabled={busy} className={`${btn} text-danger`} onClick={() => setConfirmDelete(true)}>Delete</button>
      <button type="button" disabled={!ready || busy} title={ready ? undefined : `A set needs ${LIVE_QUESTIONS} questions first`} onClick={() => setSetup(true)}
              className="inline-flex h-10 items-center rounded-[10px] bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">Create room</button>
      {msg && <p role="alert" className="w-full text-sm text-danger">{msg}</p>}

      {confirmDelete && (
        <Modal title="Delete this set?" onClose={() => setConfirmDelete(false)}>
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Delete “{title}”?</h2>
            <p className="text-sm leading-relaxed">Questions in the question bank stay. Questions made only for this set are deleted.</p>
            <div className="flex flex-wrap justify-end gap-2.5">
              <button type="button" className={btn} onClick={() => setConfirmDelete(false)}>Keep it</button>
              <button type="button" className="h-10 rounded-[10px] bg-danger px-5 text-sm font-bold text-white"
                      onClick={() => { setConfirmDelete(false); void run(() => createClient().rpc('delete_live_set', { p_id: id }), () => void cleanupOrphans(createClient())); }}>Delete</button>
            </div>
          </div>
        </Modal>
      )}
      {setup && <CreateRoom setId={id} title={title} onClose={() => setSetup(false)} />}
    </div>
  );
}

function CreateRoom({ setId, title, onClose }: { setId: string; title: string; onClose: () => void }) {
  const router = useRouter();
  const [pts, setPts] = useState(DEFAULT_POINTS.map(String));
  const [lifelines, setLifelines] = useState<Lifeline[]>(['fifty', 'hint', 'companion']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function create() {
    const nums = pts.map((p) => Number(p.replace(/,/g, '')));
    if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 100000000000)) { setErr('Points must be whole numbers, zero or more.'); return; }
    if (nums.some((n, i) => i > 0 && n < nums[i - 1])) { setErr('Points should not go down from one question to the next.'); return; }
    setBusy(true); setErr(null);
    const { data, error } = await createClient().rpc('create_live_room', { p_set_id: setId, p_points: nums, p_lifelines: lifelines });
    if (error) { setErr(error.message); setBusy(false); return; }
    const row = (Array.isArray(data) ? data[0] : data) as { room_id: string };
    router.push(`/admin/live/rooms/${row.room_id}`);
  }

  return (
    <Modal title="Create a room" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <h2 className="font-display text-2xl font-bold">Create a room</h2>
        <p className="text-sm text-muted">Set: <strong className="break-words text-ink">{title}</strong>. Once a room is made, this set cannot be changed. Points for each question:</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          {pts.map((p, i) => (
            <label key={i} className="flex items-center gap-2 text-sm font-semibold">
              <span className="w-6 text-muted">{i + 1}{(CHECKPOINTS as readonly number[]).includes(i + 1) ? '⚑' : ''}</span>
              <input inputMode="numeric" value={p} onChange={(e) => setPts((a) => a.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Points for question ${i + 1}`}
                     className="h-10 w-full min-w-0 rounded-lg border border-line-strong px-2 font-normal" />
              <span className="hidden w-16 shrink-0 text-xs font-normal text-muted sm:block">{Number(p) > 0 ? formatPoints(Number(p)) : ''}</span>
            </label>
          ))}
        </div>
        <fieldset className="flex flex-col gap-1.5 rounded-xl bg-cream p-3">
          <legend className="px-1 text-sm font-semibold">Lifelines for this room</legend>
          {LIFELINES.map((l) => (
            <label key={l.key} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4" checked={lifelines.includes(l.key)}
                     onChange={(e) => setLifelines((a) => (e.target.checked ? [...a, l.key] : a.filter((x) => x !== l.key)))} />
              <span className="font-semibold">{l.label}</span><span className="text-muted">· {l.help}</span>
            </label>
          ))}
        </fieldset>
        <p className="text-xs text-muted">⚑ Checkpoints: a wrong answer or timeout keeps the points of the last checkpoint cleared.</p>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" className={btn} onClick={onClose}>Cancel</button>
          <button type="button" disabled={busy} onClick={() => void create()} className="h-10 rounded-[10px] bg-brand px-5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Creating…' : 'Create room'}</button>
        </div>
      </div>
    </Modal>
  );
}
