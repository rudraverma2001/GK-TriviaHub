import type { ReactNode } from 'react';
import type { RichNode } from '@/features/quizzes/types';

// Draws saved rich text. It only knows a short list of safe elements, so nothing a user types
// can run as code, even when a challenge is read in the admin's own session.

const IMAGE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/question-images/`;
const ALIGN: Record<string, string> = { center: 'text-center', right: 'text-right', left: 'text-left' };

/** True when rich text holds something to show: real words or a picture. An empty paragraph or only spaces does not count. */
export function hasRichText(doc: RichNode | null | undefined): boolean {
  if (!doc) return false;
  if (doc.type === 'image') return true;
  if (typeof doc.text === 'string' && doc.text.trim() !== '') return true;
  return (doc.content ?? []).some(hasRichText);
}

function alignClass(node: RichNode) {
  return ALIGN[String(node.attrs?.textAlign ?? 'left')] ?? 'text-left';
}

function safeHref(value: unknown): string | null {
  const href = String(value ?? '').trim();
  return /^https?:\/\//i.test(href) ? href : null;
}

function renderText(node: RichNode, key: number): ReactNode {
  let out: ReactNode = node.text ?? '';
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') out = <strong>{out}</strong>;
    else if (mark.type === 'italic') out = <em>{out}</em>;
    else if (mark.type === 'underline') out = <u>{out}</u>;
    else if (mark.type === 'link') {
      const href = safeHref(mark.attrs?.href);
      if (href)
        out = (
          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-brand underline">
            {out}
          </a>
        );
    }
  }
  return <span key={key}>{out}</span>;
}

function renderNode(node: RichNode, key: number): ReactNode {
  const kids = (node.content ?? []).map(renderNode);
  switch (node.type) {
    case 'text':
      return renderText(node, key);
    case 'paragraph':
      return <p key={key} className={alignClass(node)}>{kids}</p>;
    case 'heading':
      return <h3 key={key} className={`font-display text-lg font-semibold ${alignClass(node)}`}>{kids}</h3>;
    case 'bulletList':
      return <ul key={key} className="list-disc space-y-1 pl-6">{kids}</ul>;
    case 'orderedList':
      return <ol key={key} className="list-decimal space-y-1 pl-6">{kids}</ol>;
    case 'listItem':
      return <li key={key}>{kids}</li>;
    case 'hardBreak':
      return <br key={key} />;
    case 'image': {
      const src = String(node.attrs?.src ?? '');
      if (!src.startsWith(IMAGE_PREFIX)) return null;
      // eslint-disable-next-line @next/next/no-img-element
      return <img key={key} src={src} alt={String(node.attrs?.alt ?? '')} className="max-h-80 max-w-full rounded-lg" />;
    }
    default:
      return null;
  }
}

export function RichContent({ doc, className = '' }: { doc: RichNode | null | undefined; className?: string }) {
  if (!doc?.content?.length) return null;
  return <div className={`space-y-3 break-words ${className}`}>{doc.content.map(renderNode)}</div>;
}

export function questionImageUrl(path: string | null): string | null {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/question-images/${path}` : null;
}
