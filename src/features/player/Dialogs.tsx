'use client';

import { useEffect, useRef } from 'react';

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4">
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
           className="flex max-h-full w-full max-w-[480px] flex-col gap-5 overflow-y-auto rounded-[20px] bg-white p-6 shadow-2xl outline-none">
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function SubmitDialog({
  counts, busy, onCancel, onGo, onSubmit,
}: {
  counts: { locked: number; selectedNotLocked: number; notAnswered: number; firstSelectedIndex: number };
  busy: boolean; onCancel: () => void; onGo: (i: number) => void; onSubmit: () => void;
}) {
  return (
    <Modal title="Submit your quiz?" onClose={onCancel}>
      <ul className="flex flex-col gap-2 text-[15px]">
        <li className="flex justify-between rounded-lg bg-[#ede9fe] px-3 py-2"><span>Locked and counted</span><strong>{counts.locked}</strong></li>
        <li className="flex justify-between rounded-lg bg-[#ecebf3] px-3 py-2"><span>Not answered</span><strong>{counts.notAnswered}</strong></li>
      </ul>
      {counts.selectedNotLocked > 0 && (
        <div className="rounded-xl border border-note-line bg-note p-3.5 text-sm leading-relaxed">
          <strong>{counts.selectedNotLocked} selected but not locked.</strong> They will not be scored and will not be saved.
          <button type="button" onClick={() => onGo(counts.firstSelectedIndex)} className="ml-1 font-semibold text-brand underline">
            Go to question {counts.firstSelectedIndex + 1}
          </button>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" onClick={onCancel} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Keep going</button>
        <button type="button" disabled={busy} onClick={onSubmit} className="h-11 rounded-[10px] bg-gold px-6 text-sm font-bold text-ink disabled:opacity-60">
          {busy ? 'Submitting…' : 'Submit now'}
        </button>
      </div>
    </Modal>
  );
}

export function TimeUpDialog({ message }: { message: string }) {
  return (
    <Modal title="Time’s up">
      <p className="text-[15px] leading-relaxed">Your quiz is being submitted automatically. Nothing more can be locked.</p>
      <p role="status" aria-live="polite" className="rounded-xl border border-note-line bg-note p-3.5 text-sm leading-relaxed">
        {message || 'Scoring your answers…'}
      </p>
      <p className="text-[13px] text-muted">If your connection dropped, answers you locked in time are sent as soon as you are back online, for up to 2 minutes after zero.</p>
    </Modal>
  );
}

export function LeaveDialog({ guest, onStay, onLeave }: { guest: boolean; onStay: () => void; onLeave: () => void }) {
  return (
    <Modal title="Leave the quiz?" onClose={onStay}>
      <p className="text-[15px] leading-relaxed">
        {guest
          ? 'Your locked answers are kept on this device, and the timer keeps running. If you close this browser tab they are lost.'
          : 'Your locked answers are saved and the timer keeps running. You can come back from the quiz card and press Resume.'}
      </p>
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" onClick={onLeave} className="h-11 rounded-[10px] px-4 text-sm font-semibold text-[#3b3a55]">Leave</button>
        <button type="button" onClick={onStay} className="h-11 rounded-[10px] bg-brand px-6 text-sm font-bold text-white">Stay in the quiz</button>
      </div>
    </Modal>
  );
}
