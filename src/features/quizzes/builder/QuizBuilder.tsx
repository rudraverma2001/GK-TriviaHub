'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { blankQuestion } from '@/features/questions/defaults';
import { QuestionEditor } from '@/features/questions/QuestionEditor';
import type { Tag } from '@/features/questions/TagPicker';
import { formatMarks } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { QuizStatusActions } from '../QuizStatusActions';
import { AddToBankDialog } from './AddToBankDialog';
import { BankPicker } from './BankPicker';
import { DEFAULT_MARKS, fetchBuilderQuestions, moveItem, parseMarks, totalMarks, validateQuiz, type BuilderQuestion, type QuizStatus } from './model';
import { QuestionRow } from './QuestionRow';

export type BuilderInitial = {
  id: string | null; title: string; description: string; minutes: string; categoryId: string; collectionId: string;
  status: QuizStatus; attempts: number; questions: BuilderQuestion[];
};
type Opt = { id: string; name: string };
type Source = { kind: 'row'; from: number } | { kind: 'bank'; id: string };
type Message = { ok: boolean; text: string };

const STATUS_STYLE: Record<QuizStatus, string> = { draft: 'bg-[#fef3c7] text-[#92400e]', released: 'bg-[#dcfce7] text-good', archived: 'bg-[#ecebf3] text-[#3b3a55]' };
const input = 'h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px] disabled:bg-[#f1f0f6]';

export function QuizBuilder({ initial, categories, collections, tags, defaultNote }: {
  initial: BuilderInitial; categories: Opt[]; collections: Opt[]; tags: Tag[]; defaultNote: string;
}) {
  const router = useRouter();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [d, setD] = useState({ title: initial.title, description: initial.description, minutes: initial.minutes, categoryId: initial.categoryId, collectionId: initial.collectionId });
  const [list, setList] = useState(initial.questions);
  const [bulk, setBulk] = useState<{ correct: string; wrong: string }>({ ...DEFAULT_MARKS });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Message | null>(null);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pendingBank, setPendingBank] = useState<BuilderQuestion | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const listEnd = useRef<HTMLDivElement>(null);

  const locked = initial.status !== 'draft';
  const touch = () => { setDirty(true); setMsg(null); };
  const setDetail = (k: keyof typeof d) => (v: string) => { setD((p) => ({ ...p, [k]: v })); touch(); };
  const changeList = (fn: (prev: BuilderQuestion[]) => BuilderQuestion[]) => { setList(fn); touch(); };
  const addedIds = new Set(list.map((q) => q.id));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  async function addById(id: string, at?: number) {
    if (addedIds.has(id)) return;
    try {
      const [q] = await fetchBuilderQuestions(createClient(), [id]);
      if (!q) { setMsg({ ok: false, text: 'That question could not be loaded.' }); return; }
      insert(q, at);
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not add the question.' }); }
  }
  function insert(q: BuilderQuestion, at?: number) {
    changeList((prev) => {
      if (prev.some((x) => x.id === q.id)) return prev;
      const next = [...prev];
      next.splice(at ?? next.length, 0, q);
      return next;
    });
  }
  const setMarks = (i: number, field: 'marksCorrect' | 'marksWrong', value: string) =>
    changeList((p) => p.map((q, j) => (j === i ? { ...q, [field]: value } : q)));
  const move = (from: number, to: number) => changeList((p) => moveItem(p, from, to));
  const remove = (i: number) => changeList((p) => p.filter((_, j) => j !== i));
  const applyBulk = () => {
    if (parseMarks(bulk.correct) === null || parseMarks(bulk.wrong) === null) { setMsg({ ok: false, text: 'Marks must be numbers, zero or more.' }); return; }
    changeList((p) => p.map((q) => ({ ...q, marksCorrect: bulk.correct, marksWrong: bulk.wrong })));
  };

  function drop(at: number) {
    if (source?.kind === 'row') move(source.from, Math.min(at, list.length - 1));
    else if (source?.kind === 'bank') void addById(source.id, at);
    setSource(null); setOverIndex(null);
  }

  async function onNewQuestionSaved(id: string) {
    try {
      const [q] = await fetchBuilderQuestions(createClient(), [id]);
      setCreating(false);
      if (q) setPendingBank(q);
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not load the new question.' }); setCreating(false); }
  }
  async function chooseBank(inBank: boolean) {
    if (!pendingBank) return;
    const q = pendingBank;
    if (!inBank) {
      const { error } = await createClient().from('questions').update({ in_bank: false }).eq('id', q.id);
      if (error) { setMsg({ ok: false, text: error.message }); setPendingBank(null); return; }
    }
    insert({ ...q, inBank }); setPendingBank(null);
    setTimeout(() => listEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  }

  async function save(release: boolean) {
    const problem = validateQuiz(d, list, release);
    if (problem) { setMsg({ ok: false, text: problem }); return; }
    setBusy(true); setMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase.rpc('save_quiz', { p: {
      id: initial.id, title: d.title.trim(), description: d.description, duration_minutes: Number(d.minutes),
      category_id: d.categoryId || null, collection_id: d.collectionId || null,
      questions: list.map((q) => ({ question_id: q.id, marks_correct: parseMarks(q.marksCorrect), marks_wrong: parseMarks(q.marksWrong) })),
    } });
    if (error) { setBusy(false); setMsg({ ok: false, text: error.message }); return; }
    const id = data as string;
    if (release) {
      const { error: relErr } = await supabase.from('quizzes').update({ status: 'released' }).eq('id', id);
      if (relErr) {
        setBusy(false); setDirty(false);
        setMsg({ ok: false, text: `${relErr.message} Your changes are saved as a draft.` });
        if (!initial.id) router.replace(`/admin/quizzes/${id}`); else router.refresh();
        return;
      }
    }
    setBusy(false); setDirty(false);
    if (!initial.id || release) { router.replace(`/admin/quizzes/${id}${release ? '?released=1' : '?saved=1'}`); router.refresh(); return; }
    setMsg({ ok: true, text: locked ? 'Changes saved.' : 'Draft saved.' }); router.refresh();
  }

  const stat = 'flex flex-col whitespace-nowrap rounded-xl bg-cream px-4 py-2.5 text-xs font-semibold text-muted';
  const picker = (
    <BankPicker categories={categories} tags={tags} addedIds={addedIds} disabled={locked} onClose={() => setPanel(false)}
                onAdd={(id) => void addById(id)} onDragCard={(id) => setSource(id ? { kind: 'bank', id } : null)} />
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <Link href="/admin/quizzes" className="text-sm font-semibold text-brand hover:underline">← Quizzes</Link>
        <label className="min-w-[220px] flex-1">
          <span className="sr-only">Quiz title</span>
          <input value={d.title} onChange={(e) => setDetail('title')(e.target.value)} maxLength={120} placeholder="Quiz title" className={`${input} w-full font-display text-xl font-bold`} />
        </label>
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${STATUS_STYLE[initial.status]}`}>{initial.id ? initial.status : 'draft'}</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || (!dirty && !!initial.id)} onClick={() => save(false)}
                  className="h-11 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold disabled:opacity-50">{busy ? 'Saving…' : locked ? 'Save changes' : 'Save draft'}</button>
          {!locked && <button type="button" disabled={busy} onClick={() => save(true)} className="h-11 rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">Release quiz</button>}
        </div>
      </header>

      {locked && (
        <p className="rounded-xl border border-[#f3d88a] bg-note p-3 text-sm">
          This quiz is {initial.status}, so its questions, order and marks are locked{initial.attempts ? ` (${initial.attempts} result${initial.attempts === 1 ? '' : 's'} stored)` : ''}.
          You can still change the title, description, timer, category and collection. To fix a question, open it in the question bank; stored results are rescored if the answer changes.
        </p>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? 'bg-[#dcfce7] text-good' : 'bg-[#fde2e4] text-danger'}`}>{msg.text}</p>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <main className="flex min-w-0 flex-col gap-4">
          <section aria-label="Quiz details" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Timer (minutes)
                <input type="number" min={1} max={600} value={d.minutes} onChange={(e) => setDetail('minutes')(e.target.value)} className={input} />
                <span className="text-xs font-normal text-muted">for the whole quiz</span>
              </label>
              <div className="flex gap-3">
                <div className={stat}>Questions<span className="font-display text-2xl text-ink">{list.length}</span></div>
                <div className={stat}>Total marks<span className="font-display text-2xl text-ink">{formatMarks(totalMarks(list))}</span></div>
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Quiz category (optional)
                <select value={d.categoryId} onChange={(e) => setDetail('categoryId')(e.target.value)} className={input}>
                  <option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Home collection (optional)
                <select value={d.collectionId} onChange={(e) => setDetail('collectionId')(e.target.value)} className={input}>
                  <option value="">None</option>{collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Description (optional)
              <textarea value={d.description} onChange={(e) => setDetail('description')(e.target.value)} maxLength={500} rows={2}
                        className="rounded-[10px] border border-line-strong bg-white px-3 py-2.5 text-[15px] font-normal" />
              <span className="text-xs font-normal text-muted">{d.description.length}/500 · shown on the quiz start page</span>
            </label>
            {!locked && list.length > 1 && (
              <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3 text-sm font-semibold">
                <span className="pb-2.5 text-muted">Set the same marks for every question:</span>
                <label className="flex items-center gap-1.5">Correct +<input type="number" min={0} step={0.25} value={bulk.correct} onChange={(e) => setBulk({ ...bulk, correct: e.target.value })} aria-label="Marks for correct, all questions" className="h-9 w-20 rounded-lg border border-line-strong px-2 font-normal" /></label>
                <label className="flex items-center gap-1.5">Wrong −<input type="number" min={0} step={0.25} value={bulk.wrong} onChange={(e) => setBulk({ ...bulk, wrong: e.target.value })} aria-label="Marks deducted for wrong, all questions" className="h-9 w-20 rounded-lg border border-line-strong px-2 font-normal" /></label>
                <button type="button" onClick={applyBulk} className="h-9 rounded-lg border border-line-strong bg-white px-3">Apply to all</button>
              </div>
            )}
          </section>

          {list.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">
              No questions yet.{!locked && ' Create a new one, or pick from the question bank.'}
            </div>
          )}
          {list.map((q, i) => (
            <QuestionRow key={q.id} q={q} number={i + 1} total={list.length} locked={locked}
                         onMarks={(f, v) => setMarks(i, f, v)} onMove={(to) => move(i, to)} onRemove={() => remove(i)}
                         drag={{ onDragStart: () => setSource({ kind: 'row', from: i }), onDragEnd: () => { setSource(null); setOverIndex(null); }, onDropHere: () => drop(i), isOver: source !== null && overIndex === i, onOver: () => setOverIndex(i) }} />
          ))}

          {!locked && (
            <>
              <div ref={listEnd} onDragOver={(e) => { e.preventDefault(); setOverIndex(list.length); }} onDrop={(e) => { e.preventDefault(); drop(list.length); }}
                   className={`rounded-2xl border-2 border-dashed p-4 text-center text-sm ${source && overIndex === list.length ? 'border-brand bg-[#eef0ff] text-brand' : 'border-[#c9c7d9] text-muted'}`}>
                {source ? `Drop here to add as question ${list.length + 1}` : 'Add questions below, or drag a card here'}
              </div>
              <div className="relative">
                <button type="button" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(!menu)}
                        className="h-11 rounded-[10px] bg-night px-5 text-sm font-semibold text-white">+ Add question</button>
                {menu && (
                  <div role="menu" className="absolute left-0 top-12 z-20 flex w-72 flex-col rounded-xl border border-line bg-white p-1.5 shadow-lg">
                    <button type="button" role="menuitem" onClick={() => { setMenu(false); setCreating(true); }} className="flex flex-col rounded-lg p-3 text-left hover:bg-cream">
                      <span className="text-sm font-semibold">Create new question</span><span className="text-xs text-muted">Write one from scratch, right here</span>
                    </button>
                    {!isDesktop && (
                      <button type="button" role="menuitem" onClick={() => { setMenu(false); setPanel(true); }} className="flex flex-col rounded-lg p-3 text-left hover:bg-cream">
                        <span className="text-sm font-semibold">Pick from question bank</span><span className="text-xs text-muted">Open the panel, then tap + Add</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {initial.id && (
            <section aria-label="Archive or delete" className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <QuizStatusActions id={initial.id} title={d.title || 'this quiz'} status={initial.status} attempts={initial.attempts} onDeleted={() => router.push('/admin/quizzes')} />
            </section>
          )}
        </main>

        {!locked && isDesktop && <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto">{picker}</div>}
      </div>

      {!locked && !isDesktop && panel && <Modal title="Question bank" onClose={() => setPanel(false)} wide>{picker}</Modal>}
      {creating && (
        <Modal title="Create a new question" onClose={() => setCreating(false)} wide dismissable={false}>
          <QuestionEditor initial={blankQuestion()} categories={categories} tags={tags} defaultNote={defaultNote} usage={[]}
                          embedded={{ onSaved: (id) => void onNewQuestionSaved(id), onCancel: () => setCreating(false) }} />
        </Modal>
      )}
      {pendingBank && <AddToBankDialog question={pendingBank} quizTitle={d.title} onChoose={(v) => void chooseBank(v)}
                                        onCancel={() => { setPendingBank(null); }} />}
    </div>
  );
}
