'use client';

import { useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { RichContent } from '@/components/rich/RichContent';
import { isBlankDoc } from '@/components/rich/richText';
import { RichTextEditor } from '@/features/questions/RichTextEditor';
import type { RichNode, ReviewQuestion } from '@/features/quizzes/types';
import { createClient } from '@/lib/supabase/client';
import { MAX_PROOF_FILES, removeProofs, uploadProofs } from './proofs';

const LETTERS = ['A', 'B', 'C', 'D'];
const label = 'text-sm font-semibold';

export function ChallengeDialog({ question, quizId, quizTitle, userId, onClose, onSent }: {
  question: ReviewQuestion; quizId: string; quizTitle: string; userId: string; onClose: () => void; onSent: () => void;
}) {
  const [answer, setAnswer] = useState('');
  const [why, setWhy] = useState<RichNode | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const isMcq = question.type === 'mcq';
  const currentLabel = isMcq && question.correct_option !== null ? `${LETTERS[question.correct_option]}. ${question.options?.[question.correct_option]}` : question.correct_text;

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)];
    if (next.length > MAX_PROOF_FILES) setError(`You can add at most ${MAX_PROOF_FILES} files.`);
    else setError('');
    setFiles(next.slice(0, MAX_PROOF_FILES));
    if (picker.current) picker.current.value = '';
  }

  function problem(): string | null {
    if (!answer.trim()) return isMcq ? 'Choose the option you think is correct.' : 'Type the answer you think is correct.';
    if (isMcq && Number(answer) === question.correct_option) return 'That is already the current answer. Choose a different option.';
    if (isBlankDoc(why)) return 'Explain why you think so.';
    const url = link.trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) return 'The link must start with http:// or https://';
    if (files.length === 0 && !url) return 'Add at least one file or one link as proof.';
    return null;
  }

  async function send() {
    const bad = problem();
    if (bad) { setError(bad); return; }
    setBusy(true); setError('');
    let uploaded: Awaited<ReturnType<typeof uploadProofs>> = [];
    try {
      uploaded = await uploadProofs(userId, files);
      const { error: err } = await createClient().rpc('create_challenge', {
        p_question_id: question.id, p_quiz_id: quizId, p_proposed_answer: answer.trim(), p_description: why,
        p_proof_link: link.trim() || null, p_files: uploaded,
      });
      if (err) throw new Error(err.message);
      onSent();
    } catch (e) {
      if (uploaded.length) await removeProofs(uploaded.map((u) => u.path));
      setError(e instanceof Error ? e.message : 'Could not send the challenge.');
      setBusy(false);
    }
  }

  return (
    <Modal title="Challenge this answer" onClose={onClose} wide dismissable={!busy}>
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">Challenge this answer</h2>
            <p className="text-sm text-muted">Think the quiz master got it wrong? Tell us why and show us proof.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="size-10 flex-none rounded-lg border border-line-strong">✕</button>
        </div>

        <div className="rounded-xl border border-line bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">{quizTitle} · Question {question.position}</p>
          <RichContent doc={question.body} className="mt-1 text-[16px] font-semibold" />
          <p className="mt-2 text-sm text-muted">Current answer: <strong className="text-ink">{currentLabel}</strong></p>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className={label}>{isMcq ? 'Which option do you think is correct?' : 'What do you think the correct answer is?'} <span className="text-danger">*</span></legend>
          {isMcq ? (
            <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
              {question.options?.map((text, i) => (
                <button key={i} type="button" role="radio" aria-checked={answer === String(i)} onClick={() => setAnswer(String(i))}
                        className={`flex items-stretch overflow-hidden rounded-xl border-2 text-left text-[15px] ${answer === String(i) ? 'border-picked bg-picked-soft' : 'border-line bg-white'}`}>
                  <span className={`flex w-9 flex-none items-center justify-center font-bold ${answer === String(i) ? 'bg-picked text-white' : 'bg-[#ecebf3]'}`}>{LETTERS[i]}</span>
                  <span className="min-w-0 flex-1 break-words px-3 py-2.5">{text}{question.correct_option === i && <em className="ml-2 text-xs text-muted">(current)</em>}</span>
                </button>
              ))}
            </div>
          ) : (
            <input value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={200} aria-label="Proposed answer"
                   className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px]" />
          )}
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor="challenge-why" className={label}>Why do you think so? <span className="text-danger">*</span></label>
          <RichTextEditor id="challenge-why" label="Why do you think so" value={why} minHeight={90} onChange={(doc) => setWhy(doc)} />
        </div>

        <div className="flex flex-col gap-2">
          <span className={label}>Proof <span className="text-danger">*</span> <span className="font-normal text-muted">Add at least one file or one link</span></span>
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-[#9c9ab8] bg-white p-3">
            {files.map((f, i) => (
              <div key={`${f.name}-${i}`} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 break-all">{f.name} <span className="text-muted">· {Math.max(1, Math.round(f.size / 1024))} KB</span></span>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="size-8 rounded-lg border border-line-strong">✕</button>
              </div>
            ))}
            {files.length < MAX_PROOF_FILES && (
              <button type="button" onClick={() => picker.current?.click()} className="h-10 w-fit rounded-lg border border-line-strong px-4 text-sm font-semibold hover:bg-cream">Upload image or PDF</button>
            )}
            <input ref={picker} type="file" multiple accept="image/png,image/jpeg,image/webp,application/pdf" className="sr-only" aria-label="Choose proof files" onChange={(e) => addFiles(e.target.files)} />
            <span className="text-xs text-muted">Up to {MAX_PROOF_FILES} files, 2 MB each. Pictures are shrunk automatically.</span>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Or paste a link
            <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={500} placeholder="https://" inputMode="url"
                   className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px] font-normal" />
          </label>
        </div>

        {error && <p role="alert" className="rounded-lg bg-[#fde2e4] px-3 py-2 text-sm font-medium text-danger">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted">One challenge per question. You&apos;ll see the decision under Challenges.</span>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={busy} className="h-11 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold">Cancel</button>
            <button type="button" onClick={send} disabled={busy} className="h-11 rounded-[10px] bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? 'Sending…' : 'Send challenge'}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
