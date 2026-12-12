'use client';

import { difficultyLabel } from '@/lib/difficulty';
import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import type { BuilderQuestion } from './model';

const CHOICES = [
  { value: true, title: 'Yes, save to the question bank too', text: 'You can reuse it in other quizzes and find it by category and tags.' },
  { value: false, title: 'No, keep it only in this quiz', text: 'It won’t appear in the question bank or in search.' },
] as const;

export function AddToBankDialog({ question, quizTitle, onChoose, onCancel }: {
  question: BuilderQuestion; quizTitle: string; onChoose: (inBank: boolean) => void; onCancel: () => void;
}) {
  const [inBank, setInBank] = useState(true);
  return (
    <Modal title="Add this question to the question bank?" onClose={onCancel} dismissable={false}>
      <h2 className="font-display text-xl font-bold">Add this question to the question bank?</h2>
      <p className="mt-1.5 text-sm text-muted">You wrote it while building <strong>{quizTitle.trim() || 'this quiz'}</strong>. It will be in this quiz either way.</p>
      <div className="mt-4 rounded-xl border border-line bg-white p-3.5">
        <p className="whitespace-pre-wrap break-words text-[15px] font-medium">{question.bodyText}</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5">{difficultyLabel(question.difficulty)}</span>
          {question.category && <span className="rounded-full bg-[#e0e7ff] px-2.5 py-0.5 text-brand-dark">{question.category}</span>}
          <span className="rounded-full bg-[#ecebf3] px-2.5 py-0.5">{question.type === 'mcq' ? 'Multiple choice' : 'One word'}</span>
        </div>
      </div>
      <div role="radiogroup" aria-label="Where to keep the question" className="mt-4 flex flex-col gap-2.5">
        {CHOICES.map((c) => (
          <button key={c.title} type="button" role="radio" aria-checked={inBank === c.value} onClick={() => setInBank(c.value)}
                  className={`flex items-start gap-3 rounded-xl border-2 p-3.5 text-left ${inBank === c.value ? 'border-brand bg-[#eef0ff]' : 'border-line bg-white'}`}>
            <span aria-hidden className={`mt-0.5 flex size-5 flex-none items-center justify-center rounded-full border-2 ${inBank === c.value ? 'border-brand' : 'border-[#9c9ab8]'}`}>
              {inBank === c.value && <span className="size-2.5 rounded-full bg-brand" />}
            </span>
            <span className="flex flex-col"><span className="text-[15px] font-semibold">{c.title}</span><span className="text-sm text-muted">{c.text}</span></span>
          </button>
        ))}
      </div>
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="h-11 rounded-[10px] border border-line-strong bg-white px-5 text-sm font-semibold">Cancel</button>
        <button type="button" onClick={() => onChoose(inBank)} className="h-11 rounded-[10px] bg-brand px-5 text-sm font-semibold text-white">Add to quiz</button>
      </div>
    </Modal>
  );
}
