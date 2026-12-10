import type { RichNode } from '@/features/quizzes/types';

/** True when a rich-text document has no visible text (empty, or only blank lines). */
export function isBlankDoc(doc: RichNode | null | undefined): boolean {
  if (!doc) return true;
  if (doc.type === 'text') return !(doc.text ?? '').trim();
  if (doc.type === 'image') return false;
  return (doc.content ?? []).every(isBlankDoc);
}
