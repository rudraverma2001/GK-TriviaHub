export type ChallengeStatus = 'open' | 'accepted' | 'rejected';

/** How a decision is labelled and coloured (learner notices and the admin resolved list). */
export const DECISION: Record<'accepted' | 'rejected', { label: string; chip: string }> = {
  accepted: { label: 'Accepted: answer corrected', chip: 'bg-[#dcfce7] text-good' },
  rejected: { label: 'Not accepted', chip: 'bg-[#ffe4e6] text-danger' },
};

export const LETTERS = ['A', 'B', 'C', 'D'] as const;

/** Shows a stored proposed answer the way people read it: "C. Saturn" for a multiple-choice option, or the text itself. */
export function proposedLabel(type: 'mcq' | 'one_word', proposed: string, options: string[] | null): string {
  if (type !== 'mcq') return proposed;
  const i = Number(proposed);
  return Number.isInteger(i) && options?.[i] !== undefined ? `${LETTERS[i]}. ${options[i]}` : proposed;
}
