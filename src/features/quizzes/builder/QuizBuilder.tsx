'use client';

import { LIVE_QUESTIONS } from '@/features/live/types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { blankQuestion } from '@/features/questions/defaults';
import { cleanupOrphans } from '@/features/questions/images';
import { SortableList } from '@/components/ui/SortableList';
import { QuestionEditor, type EditorInitial, type Usage } from '@/features/questions/QuestionEditor';
import { loadQuestionForEditor } from '@/features/questions/load';
import type { Tag } from '@/features/questions/TagPicker';
import { formatMarks } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import { QuizStatusActions } from '../QuizStatusActions';
import { AddToBankDialog } from './AddToBankDialog';
import { DEFAULT_MARKS, fetchBuilderQuestions, moveItem, parseMarks, totalMarks, validateQuiz, type BuilderQuestion, type QuizStatus } from './model';
import { QuizSummary } from './QuizSummary';
import { QuestionRow } from './QuestionRow';

export type BuilderInitial = {
  id: string | null; title: string; description: string; minutes: string; categoryId: string; collectionId: string;
  status: QuizStatus; attempts: number; questions: BuilderQuestion[];
};
type Opt = { id: string; name: string };
type Message = { ok: boolean; text: string };

const STATUS_STYLE: Record<QuizStatus, string> = { draft: 'bg-[#fef3c7] text-[#92400e]', released: 'bg-[#dcfce7] text-good', archived: 'bg-[#ecebf3] text-[#3b3a55]' };
const input = 'h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px] disabled:bg-[#f1f0f6]';

const LIVE_MAX = LIVE_QUESTIONS;

/** `live` turns the builder into the editor for a live-room question set: exactly 12 multiple-choice questions, no timer, marks or release. */
export function QuizBuilder({ initial, categories, collections, tags, defaultNote, live = false }: {
  initial: BuilderInitial; categories: Opt[]; collections: Opt[]; tags: Tag[]; defaultNote: string; live?: boolean;
}) {
  const router = useRouter();
  const [d, setD] = useState({ title: initial.title, description: initial.description, minutes: initial.minutes, categoryId: initial.categoryId, collectionId: initial.collectionId });
  const [list, setList] = useState(initial.questions);
  const [bulk, setBulk] = useState<{ correct: string; wrong: string }>({ ...DEFAULT_MARKS });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Message | null>(null);
  const [menu, setMenu] = useState(false);
  const [askTitle, setAskTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ initial: EditorInitial; usage: Usage } | null>(null);
  const [pendingBank, setPendingBank] = useState<BuilderQuestion | null>(null);
  const listEnd = useRef<HTMLDivElement>(null);
  const addWrap = useRef<HTMLDivElement>(null);
  const addMenu = useRef<HTMLDivElement>(null);
  const [menuUp, setMenuUp] = useState(false);

  // Opens the "Add question" menu on whichever side has room; if neither side fits, scrolls the page so it is fully visible.
  useLayoutEffect(() => {
    if (!menu || !addWrap.current || !addMenu.current) return;
    const btn = addWrap.current.getBoundingClientRect();
    const need = addMenu.current.offsetHeight + 12;
    const below = window.innerHeight - btn.bottom;
    const above = btn.top;
    const up = need > below && above > below;
    setMenuUp(up);
    const room = up ? above : below;
    if (need > room) window.scrollBy({ top: up ? -(need - room) : need - room, behavior: 'smooth' });
  }, [menu]);

  const locked = initial.status !== 'draft';
  const backHref = live ? '/admin/live' : '/admin/quizzes';
  const noun = live ? 'set' : 'quiz';
  const full = live && list.length >= LIVE_MAX;
  const touch = () => { setDirty(true); setMsg(null); };
  const setDetail = (k: keyof typeof d) => (v: string) => { setD((p) => ({ ...p, [k]: v })); touch(); };
  const changeList = (fn: (prev: BuilderQuestion[]) => BuilderQuestion[]) => { setList(fn); touch(); };

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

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
  // A bank question is only taken out of the quiz. A question made just for this quiz is deleted for good, after asking.
  const askRemove = (i: number) => { if (list[i].inBank) remove(i); else setConfirmDelete(i); };
  async function deleteQuizOnly() {
    if (confirmDelete === null) return;
    const i = confirmDelete;
    const supabase = createClient();
    const { error } = await supabase.rpc('delete_quiz_only_question', { p_question_id: list[i].id });
    setConfirmDelete(null);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    setList((p) => p.filter((_, j) => j !== i));
    void cleanupOrphans(supabase);
  }
  const applyBulk = () => {
    if (parseMarks(bulk.correct) === null || parseMarks(bulk.wrong) === null) { setMsg({ ok: false, text: 'Marks must be numbers, zero or more.' }); return; }
    changeList((p) => p.map((q) => ({ ...q, marksCorrect: bulk.correct, marksWrong: bulk.wrong })));
  };

  // Edit a question in a pop-up, then refresh just that row (its marks in this quiz stay as they are).
  async function openEdit(id: string) {
    setMsg(null);
    const loaded = await loadQuestionForEditor(createClient(), id);
    if (!loaded) { setMsg({ ok: false, text: 'Could not load that question.' }); return; }
    setEditing(loaded);
  }
  async function onEdited(id: string) {
    try {
      const [fresh] = await fetchBuilderQuestions(createClient(), [id]);
      if (fresh) setList((p) => p.map((q) => (q.id === id ? { ...fresh, marksCorrect: q.marksCorrect, marksWrong: q.marksWrong, inBank: q.inBank } : q)));
      setEditing(null);
      setMsg({ ok: true, text: 'Question updated.' });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Saved, but the row could not be refreshed. Reload the page.' }); setEditing(null); }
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

  /** Saves the quiz as it is on the page (as a draft) and returns its id, or null if something needs fixing first. */
  async function persist(): Promise<string | null> {
    return saveAs(d.title.trim());
  }

  /** One place that talks to the database, for a normal quiz or a live set. */
  async function saveAs(title: string): Promise<string | null> {
    const problem = validateQuiz({ ...d, title }, list, false);
    if (problem) { setMsg({ ok: false, text: problem }); return null; }
    if (live && list.length > LIVE_MAX) { setMsg({ ok: false, text: `A set has at most ${LIVE_MAX} questions.` }); return null; }
    const payload = live
      ? { id: initial.id, title, description: '', duration_minutes: 30, questions: list.map((q) => ({ question_id: q.id })) }
      : {
        id: initial.id, title, description: d.description, duration_minutes: Number(d.minutes),
        category_id: d.categoryId || null, collection_id: d.collectionId || null,
        questions: list.map((q) => ({ question_id: q.id, marks_correct: parseMarks(q.marksCorrect), marks_wrong: parseMarks(q.marksWrong) })),
      };
    const { data, error } = await createClient().rpc(live ? 'save_live_set' : 'save_quiz', { p: payload });
    if (error) { setMsg({ ok: false, text: error.message }); return null; }
    return data as string;
  }

  async function save(release: boolean) {
    if (release) { const problem = validateQuiz(d, list, true); if (problem) { setMsg({ ok: false, text: problem }); return; } }
    setBusy(true); setMsg(null);
    const id = await persist();
    if (!id) { setBusy(false); return; }
    const supabase = createClient();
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
    if (!initial.id || release) { router.replace(`${live ? '/admin/live/sets' : '/admin/quizzes'}/${id}${release ? '?released=1' : '?saved=1'}`); router.refresh(); return; }
    setMsg({ ok: true, text: locked ? 'Changes saved.' : 'Draft saved.' }); router.refresh();
  }

  /** "Add from question bank": keeps the quiz safe as a draft first, then opens the bank in pick mode. */
  async function goToBank() {
    if (!d.title.trim()) { setTitleDraft(''); setAskTitle(true); return; }
    setBusy(true); setMsg(null);
    const id = initial.id && !dirty ? initial.id : await persist();
    if (!id) { setBusy(false); return; }
    setDirty(false);
    router.push(`/admin/questions?pickFor=${id}`);
  }
  function confirmTitle() {
    const t = titleDraft.trim();
    if (!t) return;
    setD((p) => ({ ...p, title: t })); setAskTitle(false);
    setTimeout(() => void goToBankWith(t), 0);
  }
  async function goToBankWith(title: string) {
    setBusy(true); setMsg(null);
    const id = await saveAs(title);
    if (!id) { setBusy(false); return; }
    setDirty(false);
    router.push(`/admin/questions?pickFor=${id}`);
  }

  const stat = 'flex flex-col whitespace-nowrap rounded-xl bg-cream px-4 py-2.5 text-xs font-semibold text-muted';
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <Link href={backHref} className="inline-block py-2 text-sm font-semibold text-brand hover:underline">{live ? '← Live rooms' : '← Quizzes'}</Link>
        <label className="min-w-[220px] flex-1">
          <span className="sr-only">Quiz title</span>
          <input value={d.title} onChange={(e) => setDetail('title')(e.target.value)} maxLength={120} placeholder={live ? 'Set title' : 'Quiz title'} className={`${input} w-full font-display text-xl font-bold`} />
        </label>
        <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${STATUS_STYLE[initial.status]}`}>{live ? (list.length === LIVE_MAX ? 'ready' : 'draft') : initial.id ? initial.status : 'draft'}</span>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || (!dirty && !!initial.id)} onClick={() => save(false)}
                  className="h-11 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold disabled:opacity-50">{busy ? 'Saving…' : locked ? 'Save changes' : 'Save draft'}</button>
          {initial.id && (dirty
            ? <button type="button" onClick={() => setMsg({ ok: false, text: `Save your changes first. The preview shows the saved ${noun}.` })} className="h-11 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold">Preview</button>
            : <Link href={`${live ? '/admin/live/sets' : '/admin/quizzes'}/${initial.id}/preview`} className="inline-flex h-11 items-center rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold">Preview</Link>)}
          {!locked && !live && <button type="button" disabled={busy} onClick={() => save(true)} className="h-11 rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">Release quiz</button>}
        </div>
      </header>

      {locked && (
        <p className="rounded-xl border border-[#f3d88a] bg-note p-3 text-sm">
          This quiz is {initial.status}, so its questions, order and marks are locked{initial.attempts ? ` (${initial.attempts} result${initial.attempts === 1 ? '' : 's'} stored)` : ''}.
          You can still change the title, description, timer, category and collection. To fix a question, open it in the question bank; stored results are rescored if the answer changes.
        </p>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? 'bg-[#dcfce7] text-good' : 'bg-[#fde2e4] text-danger'}`}>{msg.text}</p>}

      <div className="grid items-start gap-5">
        <main className="flex min-w-0 flex-col gap-4">
          {live ? (
            <section aria-label="Set details" className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
              <div className={stat}>Questions<span className="font-display text-2xl text-ink">{list.length} <span className="text-base text-muted">of {LIVE_MAX}</span></span></div>
              <p className="min-w-[220px] flex-1 text-sm text-muted">
                A set needs exactly {LIVE_MAX} multiple-choice questions, in the order they will be asked. Questions 1–2 are stage 1, 3–7 stage 2, 8–12 stage 3.
                {list.length < LIVE_MAX && ` ${LIVE_MAX - list.length} more to go.`}
              </p>
            </section>
          ) : (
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
          )}

          {list.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#9c9ab8] bg-white p-8 text-center text-muted">
              No questions yet.{!locked && ' Create a new one, or add from the question bank.'}
            </div>
          )}
          {!live && <QuizSummary questions={list} />}
          <SortableList items={list} getId={(q) => q.id} onMove={move} disabled={locked}
                        renderItem={(q, i, handle) => (
                          <QuestionRow q={q} number={i + 1} total={list.length} locked={locked} handle={handle}
                                       onMarks={(f, v) => setMarks(i, f, v)} onMove={(to) => move(i, to)} onRemove={() => askRemove(i)} onEdit={() => void openEdit(q.id)} hideMarks={live} />
                        )} />
          <div ref={listEnd} />

          {!locked && (
            <>
              <div ref={addWrap} className="relative">
                <button type="button" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu(!menu)} disabled={full}
                        className="h-11 disabled:opacity-50 rounded-[10px] bg-night px-5 text-sm font-semibold text-white">{full ? `Set is full (${LIVE_MAX})` : '+ Add question'}</button>
                {menu && (
                  <div ref={addMenu} role="menu" className={`absolute left-0 z-20 ${menuUp ? 'bottom-12' : 'top-12'} flex w-72 flex-col rounded-xl border border-line bg-white p-1.5 shadow-lg`}>
                    <button type="button" role="menuitem" onClick={() => { setMenu(false); setCreating(true); }} className="flex flex-col rounded-lg p-3 text-left hover:bg-cream">
                      <span className="text-sm font-semibold">Create new question</span><span className="text-xs text-muted">Write one from scratch, right here</span>
                    </button>
                    <button type="button" role="menuitem" disabled={busy} onClick={() => { setMenu(false); void goToBank(); }} className="flex flex-col rounded-lg p-3 text-left hover:bg-cream">
                      <span className="text-sm font-semibold">Add from question bank</span><span className="text-xs text-muted">Opens the bank. Your quiz is saved as a draft first</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {initial.id && !live && (
            <section aria-label="Archive or delete" className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <QuizStatusActions id={initial.id} title={d.title || 'this quiz'} status={initial.status} attempts={initial.attempts} onDeleted={() => router.push('/admin/quizzes')} />
            </section>
          )}
        </main>

      </div>

      {askTitle && (
        <Modal title={`Name your ${noun}`} onClose={() => setAskTitle(false)}>
          <form onSubmit={(e) => { e.preventDefault(); confirmTitle(); }} className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Name your {noun} first</h2>
            <p className="text-sm leading-relaxed text-muted">The {noun} is saved as a draft before the question bank opens, so nothing is lost. You can change the title later.</p>
            <input autoFocus value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} maxLength={120} placeholder="Quiz title" aria-label="Quiz title" className={`${input} w-full`} />
            <div className="flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setAskTitle(false)} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Cancel</button>
              <button type="submit" disabled={!titleDraft.trim()} className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white disabled:opacity-50">Save draft and open bank</button>
            </div>
          </form>
        </Modal>
      )}
      {confirmDelete !== null && (
        <Modal title="Delete this question?" onClose={() => setConfirmDelete(null)}>
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-bold">Delete this question for good?</h2>
            <p className="text-sm leading-relaxed">
              Question {confirmDelete + 1} was made only for this quiz, so removing it deletes it permanently, with its picture. It is not in the question bank and cannot be brought back.
            </p>
            <div className="flex flex-wrap justify-end gap-2.5">
              <button type="button" onClick={() => setConfirmDelete(null)} className="h-11 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold">Keep it</button>
              <button type="button" onClick={() => void deleteQuizOnly()} className="h-11 rounded-[10px] bg-danger px-5 text-sm font-bold text-white">Delete permanently</button>
            </div>
          </div>
        </Modal>
      )}
      {creating && (
        <Modal title="Create a new question" onClose={() => setCreating(false)} wide dismissable={false}>
          <QuestionEditor initial={blankQuestion()} categories={categories} tags={tags} defaultNote={defaultNote} usage={[]}
                          embedded={{ onSaved: (id) => void onNewQuestionSaved(id), onCancel: () => setCreating(false), mcqOnly: live }} />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit question" onClose={() => setEditing(null)} wide dismissable={false}>
          <QuestionEditor initial={editing.initial} categories={categories} tags={tags} defaultNote={defaultNote} usage={editing.usage}
                          embedded={{ onSaved: (id) => void onEdited(id), onCancel: () => setEditing(null), mcqOnly: live }} />
        </Modal>
      )}
      {pendingBank && <AddToBankDialog question={pendingBank} quizTitle={d.title} onChoose={(v) => void chooseBank(v)}
                                        onCancel={() => { setPendingBank(null); }} />}
    </div>
  );
}
