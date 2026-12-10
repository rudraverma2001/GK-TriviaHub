'use client';

import { useState } from 'react';
import { isBlankDoc } from '@/components/rich/richText';
import { RichTextEditor } from '@/features/questions/RichTextEditor';
import type { RichNode } from '@/features/quizzes/types';
import { createClient } from '@/lib/supabase/client';

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export function FeedbackForm({ quizzes }: { quizzes: { id: string; title: string }[] }) {
  const [rating, setRating] = useState(0);
  const [quizId, setQuizId] = useState('');
  const [comment, setComment] = useState<RichNode | null>(null);
  const [formKey, setFormKey] = useState(0); // changing it clears the text editor
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function send() {
    if (!rating) return;
    setBusy(true); setMsg(null);
    const { error } = await createClient().rpc('submit_feedback', {
      p_quiz_id: quizId || null, p_rating: rating, p_comment: isBlankDoc(comment) ? null : comment,
    });
    setBusy(false);
    if (error) { setMsg({ ok: false, text: error.message }); return; }
    setMsg({ ok: true, text: 'Thank you! Your feedback was sent.' });
    setRating(0); setQuizId(''); setComment(null); setFormKey((k) => k + 1);
  }

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-5 sm:p-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-semibold">How would you rate it? <span className="text-danger">*</span></legend>
        <div role="radiogroup" aria-label="Rating" className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} onClick={() => setRating(n)}
                    className={`flex size-12 items-center justify-center rounded-xl border text-2xl ${rating >= n ? 'border-gold bg-[#fef3c7] text-[#d97706]' : 'border-line-strong bg-white text-[#c9c7d9]'}`}>★</button>
          ))}
        </div>
        <span className="text-sm text-muted" aria-live="polite">{rating ? WORDS[rating] : 'Choose a star rating to continue.'}</span>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-semibold">About which quiz? <span className="font-normal text-muted">Optional</span>
        <select value={quizId} onChange={(e) => setQuizId(e.target.value)} className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-[15px] font-normal">
          <option value="">General feedback about the site</option>
          {quizzes.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
        </select>
      </label>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="feedback-text" className="text-sm font-semibold">Your thoughts <span className="font-normal text-muted">Optional</span></label>
        <RichTextEditor key={formKey} id="feedback-text" label="Your thoughts" value={null} minHeight={110} onChange={(doc) => setComment(doc)} />
      </div>

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-lg px-3 py-2 text-sm font-medium ${msg.ok ? 'bg-[#dcfce7] text-good' : 'bg-[#fde2e4] text-danger'}`}>{msg.text}</p>}
      <button type="button" disabled={!rating || busy} onClick={send}
              className="h-12 w-fit rounded-[10px] bg-brand px-6 text-[15px] font-semibold text-white hover:bg-brand-dark disabled:bg-[#ecebf3] disabled:text-[#5b5977]">{busy ? 'Sending…' : 'Send feedback'}</button>
    </div>
  );
}
