'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/client';
import type { RichNode } from '@/features/quizzes/types';
import { AutoText } from './AutoText';
import { imageUrl, uploadQuestionImage, removeImages } from './images';
import { RichTextEditor } from './RichTextEditor';
import { TagPicker, type Tag } from './TagPicker';

export type EditorInitial = {
  id: string | null;
  type: 'mcq' | 'one_word';
  body: RichNode | null; bodyText: string; imagePath: string | null;
  options: string[]; correctOption: number | null; accepted: string[];
  difficulty: 'easy' | 'medium' | 'hard'; categoryId: string | null; tagIds: string[];
  explanation: RichNode | null; timeSensitive: boolean; note: string;
  status: 'draft' | 'saved';
};
export type Usage = { quiz_id: string; title: string; status: 'draft' | 'released' | 'archived'; created_at: string; released_at: string | null; attempts: number }[];

export const blankQuestion = (): EditorInitial => ({
  id: null, type: 'mcq', body: null, bodyText: '', imagePath: null, options: ['', '', '', ''], correctOption: null,
  accepted: [''], difficulty: 'medium', categoryId: null, tagIds: [], explanation: null, timeSensitive: false, note: '', status: 'saved',
});

const LETTERS = ['A', 'B', 'C', 'D'];
const blank = (t: string) => !t.replace(/\s/g, '');

export type EmbeddedOptions = { onSaved: (id: string) => void; onCancel: () => void };

/** `embedded` is used inside the quiz builder: no page chrome, no drafts, and the caller decides what happens after saving. */
export function QuestionEditor({ initial, categories, tags: initialTags, defaultNote, usage, embedded }: {
  initial: EditorInitial; categories: { id: string; name: string }[]; tags: Tag[]; defaultNote: string; usage: Usage; embedded?: EmbeddedOptions;
}) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [tags, setTags] = useState(initialTags);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof EditorInitial>(k: K, v: EditorInitial[K]) => setS((p) => ({ ...p, [k]: v }));

  const inLiveQuiz = usage.some((u) => u.status !== 'draft');
  const liveAttempts = useMemo(() => usage.filter((u) => u.status !== 'draft').reduce((n, u) => n + u.attempts, 0), [usage]);
  const keyChanged = initial.id !== null && (s.type === 'mcq' ? s.correctOption !== initial.correctOption : s.accepted.join('\n') !== initial.accepted.join('\n'));

  function problems(status: 'draft' | 'saved'): string | null {
    if (blank(s.bodyText) && !s.imagePath) return 'Write the question.';
    if (status === 'draft') return null;
    if (s.type === 'mcq') {
      if (s.options.some(blank)) return 'Fill in all four options.';
      if (new Set(s.options.map((o) => o.trim().toLowerCase())).size < 4) return 'Two options are the same. Make each one different.';
      if (s.correctOption === null) return 'Choose the correct option.';
    } else if (s.accepted.filter((a) => !blank(a)).length === 0) return 'Add the correct answer.';
    return null;
  }

  async function save(status: 'draft' | 'saved') {
    const bad = problems(status);
    if (bad) { setMsg({ ok: false, text: bad }); return; }
    setBusy(true); setMsg(null);
    const supabase = createClient();
    const payload = {
      id: s.id, type: s.type, body: s.body ?? { type: 'doc', content: [] }, body_text: s.bodyText.trim().slice(0, 2000),
      image_path: s.imagePath, options: s.type === 'mcq' ? s.options.map((o) => o.trim()) : null,
      correct_option: s.type === 'mcq' ? s.correctOption : null,
      accepted_answers: s.type === 'one_word' ? s.accepted.map((a) => a.trim()).filter(Boolean) : null,
      difficulty: s.difficulty, category_id: s.categoryId, status, tag_ids: s.tagIds,
      explanation: s.explanation && s.explanation.content?.length ? s.explanation : null,
      is_time_sensitive: s.timeSensitive, time_sensitive_note: s.timeSensitive ? s.note.trim() : null,
    };
    const { data, error } = await supabase.rpc('save_question', { p: payload });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    const res = data as { id: string; rescored: number };
    const text = (status === 'draft' ? 'Saved as a draft.' : 'Saved.') +
      (res.rescored > 0 ? ` ${res.rescored} stored result${res.rescored === 1 ? ' was' : 's were'} rescored with the new answer.` : '');
    if (embedded) { embedded.onSaved(res.id); return; }
    if (!s.id) { router.replace(`/admin/questions/${res.id}?saved=1`); return; }
    setS((p) => ({ ...p, status }));
    setMsg({ ok: true, text }); router.refresh();
  }

  async function pickImage(file: File | undefined) {
    if (!file) return;
    setUploading(true); setMsg(null);
    try { const { path } = await uploadQuestionImage(file); if (s.imagePath && s.imagePath !== initial.imagePath) await removeImages([s.imagePath]); set('imagePath', path); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not upload the picture.' }); }
    finally { setUploading(false); }
  }

  const label = 'text-sm font-semibold';
  const card = 'flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        {!embedded && <Link href="/admin/questions" className="text-sm font-semibold text-brand hover:underline">← Question bank</Link>}
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{s.id ? 'Edit question' : 'New question'}</h1>
        {s.id && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.status === 'draft' ? 'bg-[#fef3c7] text-[#92400e]' : 'bg-[#dcfce7] text-good'}`}>{s.status === 'draft' ? 'Draft' : 'Saved'}</span>}
      </div>

      {inLiveQuiz && (
        <p className="rounded-xl border border-[#f3d88a] bg-note p-3 text-sm">
          This question is in a released or archived quiz. You can fix the wording, answer, explanation, category and tags, and stored results are rescored
          if the answer changes. The type can&apos;t change, and it can&apos;t go back to a draft.
        </p>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card} aria-labelledby="q-type">
            <h2 id="q-type" className={label}>Question type</h2>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Question type">
              {([['mcq', 'Multiple choice'], ['one_word', 'One word answer']] as const).map(([v, t]) => (
                <button key={v} type="button" role="radio" aria-checked={s.type === v} disabled={inLiveQuiz && s.type !== v}
                        onClick={() => set('type', v)}
                        className={`h-10 rounded-full border px-4 text-sm font-semibold disabled:opacity-40 ${s.type === v ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white'}`}>{t}</button>
              ))}
            </div>
          </section>

          <section className={card}>
            <label htmlFor="q-body" className={label}>Question</label>
            <RichTextEditor id="q-body" label="Question" value={s.body} minHeight={110} placeholder="Type the question here"
              onChange={(doc, text) => setS((p) => ({ ...p, body: doc, bodyText: text }))} />
            <div className="flex flex-col gap-2">
              <span className={label}>Picture (optional)</span>
              {s.imagePath ? (
                <div className="flex flex-col gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(s.imagePath)} alt="Question picture" className="max-h-64 max-w-full self-start rounded-lg border border-line" />
                  <div className="flex gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-line-strong px-3 text-sm font-semibold hover:bg-cream">
                      Replace<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} />
                    </label>
                    <button type="button" onClick={() => set('imagePath', null)} className="h-9 rounded-lg border border-line-strong px-3 text-sm font-semibold text-danger hover:bg-cream">Remove</button>
                  </div>
                </div>
              ) : (
                <label className="inline-flex h-10 w-fit cursor-pointer items-center rounded-lg border border-dashed border-[#9c9ab8] px-4 text-sm font-semibold hover:bg-cream">
                  {uploading ? 'Uploading…' : 'Add a picture'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(e) => pickImage(e.target.files?.[0])} />
                </label>
              )}
              <p className="text-xs text-muted">Pictures are shrunk to about 100 KB automatically.</p>
            </div>
          </section>

          <section className={card}>
            {s.type === 'mcq' ? (
              <>
                <h2 className={label}>Options <span className="font-normal text-muted">(tick the correct one)</span></h2>
                <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Correct option">
                  {s.options.map((o, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <input type="radio" name="correct" checked={s.correctOption === i} onChange={() => set('correctOption', i)} aria-label={`Option ${LETTERS[i]} is correct`} className="mt-3.5 h-5 w-5 accent-[#166534]" />
                      <span className="mt-2.5 w-5 text-sm font-bold text-muted">{LETTERS[i]}</span>
                      <AutoText value={o} aria-label={`Option ${LETTERS[i]}`} maxLength={500} placeholder={`Option ${LETTERS[i]}`}
                                onChange={(e) => set('options', s.options.map((x, j) => (j === i ? e.target.value : x)))}
                                className={s.correctOption === i ? 'border-good bg-[#f0fdf4]' : ''} />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h2 className={label}>Correct answer</h2>
                <p className="text-sm text-muted">The first answer is shown to learners. Add other spellings that should also count. Capital letters, extra spaces and punctuation don&apos;t matter.</p>
                <div className="flex flex-col gap-2">
                  {(s.accepted.length ? s.accepted : ['']).map((a, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AutoText value={a} aria-label={i === 0 ? 'Correct answer' : `Other accepted answer ${i}`} maxLength={200}
                                placeholder={i === 0 ? 'Correct answer' : 'Other accepted answer'}
                                onChange={(e) => { const list = s.accepted.length ? [...s.accepted] : ['']; list[i] = e.target.value; set('accepted', list); }} />
                      {i > 0 && <button type="button" aria-label="Remove this answer" onClick={() => set('accepted', s.accepted.filter((_, j) => j !== i))} className="mt-1.5 h-9 w-9 shrink-0 rounded-lg border border-line-strong">×</button>}
                    </div>
                  ))}
                  {s.accepted.length < 10 && <button type="button" onClick={() => set('accepted', [...(s.accepted.length ? s.accepted : ['']), ''])} className="h-9 w-fit rounded-lg border border-dashed border-[#9c9ab8] px-3 text-sm font-semibold hover:bg-cream">+ Another accepted answer</button>}
                </div>
              </>
            )}
          </section>

          <section className={card}>
            <label htmlFor="q-exp" className={label}>Explanation <span className="font-normal text-muted">(shown after the quiz)</span></label>
            <RichTextEditor id="q-exp" label="Explanation" value={s.explanation} allowImage minHeight={90} placeholder="Why is this the answer?"
              onChange={(doc) => set('explanation', doc)} />
            <label className="flex items-start gap-2.5 text-sm font-medium">
              <input type="checkbox" checked={s.timeSensitive} className="mt-0.5 h-5 w-5 accent-[#4338ca]"
                     onChange={(e) => { set('timeSensitive', e.target.checked); if (e.target.checked && blank(s.note)) set('note', defaultNote); }} />
              <span>This answer may change over time <span className="block font-normal text-muted">A note appears next to the answer in the review.</span></span>
            </label>
            {s.timeSensitive && <AutoText value={s.note} maxLength={1000} aria-label="Note shown to learners" onChange={(e) => set('note', e.target.value)} />}
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <label className={label} htmlFor="q-diff">Difficulty</label>
            <select id="q-diff" value={s.difficulty} onChange={(e) => set('difficulty', e.target.value as EditorInitial['difficulty'])} className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px]">
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
            <label className={label} htmlFor="q-cat">Category</label>
            <select id="q-cat" value={s.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value || null)} className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px]">
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <span className={label}>Tags</span>
            <TagPicker all={tags} selected={s.tagIds} onChange={(ids) => set('tagIds', ids)} onCreated={(t) => setTags((p) => [...p, t])} />
          </section>

          {s.id && (
            <section className={card} aria-labelledby="used-in">
              <h2 id="used-in" className={label}>Used in</h2>
              {usage.length === 0 ? <p className="text-sm text-muted">Not used in any quiz yet.</p> : (
                <ul className="flex flex-col gap-2">
                  {usage.map((u) => (
                    <li key={u.quiz_id} className="rounded-lg border border-line p-2.5 text-sm">
                      <Link href={`/admin/quizzes/${u.quiz_id}`} className="break-words font-semibold text-brand hover:underline">{u.title}</Link>
                      <div className="text-muted">{u.status === 'draft' ? 'Draft quiz' : u.status === 'released' ? 'Released' : 'Archived'} · created {formatDate(u.created_at)}{u.released_at ? ` · released ${formatDate(u.released_at)}` : ''} · {u.attempts} result{u.attempts === 1 ? '' : 's'}</div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </aside>
      </div>

      {keyChanged && liveAttempts > 0 && (
        <p className="rounded-xl border border-[#f3d88a] bg-note p-3 text-sm" role="status">
          You changed the answer. Saving will rescore {liveAttempts} stored result{liveAttempts === 1 ? '' : 's'} from released quizzes.
        </p>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-xl p-3 text-sm font-medium ${msg.ok ? 'bg-[#dcfce7] text-good' : 'bg-[#fde2e4] text-danger'}`}>{msg.text}</p>}

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-3 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <button type="button" disabled={busy} onClick={() => save('saved')} className="h-11 rounded-[10px] bg-brand px-6 text-[15px] font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? 'Saving…' : embedded ? 'Save question' : 'Save'}</button>
        {!embedded && <button type="button" disabled={busy || inLiveQuiz} onClick={() => save('draft')} title={inLiveQuiz ? 'Not available: this question is in a released quiz' : undefined}
                className="h-11 rounded-[10px] border border-line-strong bg-white px-6 text-[15px] font-semibold disabled:opacity-40">Save to draft</button>}
        {embedded
          ? <button type="button" onClick={embedded.onCancel} className="inline-flex h-11 items-center px-3 text-sm font-semibold text-muted hover:underline">Cancel</button>
          : <Link href="/admin/questions" className="inline-flex h-11 items-center px-3 text-sm font-semibold text-muted hover:underline">Cancel</Link>}
      </div>
    </div>
  );
}
