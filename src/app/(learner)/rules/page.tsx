import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Rules' };

const notes = [
  'Each quiz shows one question at a time. Use the question list to jump around and see how many are left.',
  'One-word questions: type a single word or short answer. Spelling counts, but capital letters, extra spaces and punctuation at the start or end are ignored.',
  'There is one timer for the whole quiz. It keeps running if you leave or lose connection.',
  'When the timer reaches zero, your quiz is submitted and nothing more can be locked. Only locked answers are scored.',
  'Correct answers, your score and explanations appear only after you submit.',
  'Each quiz can be attempted once. If you leave a running attempt, you can resume it from the quiz card until the timer ends.',
  'After you submit, signed-in users can challenge an answer with a reason and proof, and rate each question with a thumbs up or down.',
  'Guests can take each quiz once. Their result is kept only in that browser. If a guest taps Sign in on the site and finishes signing in within 3 hours, the result is added to their account. Guests can’t challenge answers or send feedback until they have an account.',
];

export default function RulesPage() {
  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-8">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">Rules</h1>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[22px] font-semibold">Marking</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#dcfce7] p-4 text-[#166534]"><strong>Correct answer</strong><p className="text-sm">Locked and right: you earn the marks shown on the question.</p></div>
          <div className="rounded-xl bg-[#ffe4e6] p-4 text-danger"><strong>Wrong answer</strong><p className="text-sm">Locked and wrong: the penalty shown on the question is deducted. Some questions have none.</p></div>
          <div className="rounded-xl bg-[#ecebf3] p-4 text-[#3b3a55]"><strong>Not answered</strong><p className="text-sm">Scores 0.</p></div>
        </div>
        <p className="text-sm text-muted">Marks can have up to two decimals, for example +1.25 or −0.33.</p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[22px] font-semibold">Selecting and locking</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
            <div className="flex overflow-hidden rounded-xl border-2 border-picked bg-picked-soft">
              <span className="flex w-[38px] items-center justify-center bg-picked font-bold text-white">B</span>
              <span className="px-3 py-[11px]">Selected</span>
            </div>
            <p className="text-sm text-muted">Blue outline. It is only a pick and is not scored yet. Tap it again to deselect. If you leave without locking, nobody keeps it.</p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
            <div className="flex overflow-hidden rounded-xl border-2 border-locked bg-locked text-white">
              <span className="flex w-[38px] items-center justify-center bg-black/20 font-bold">B</span>
              <span className="flex-1 px-3 py-[11px]">Locked</span><span aria-hidden className="px-3 py-[11px]">🔒</span>
            </div>
            <p className="text-sm text-muted">Solid violet with a lock. It is final and it is the only state that is scored.</p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-[22px] font-semibold">Good to know</h2>
        <ul className="flex list-disc flex-col gap-2.5 pl-5 text-[15px] leading-relaxed">
          {notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      </section>
    </div>
  );
}
