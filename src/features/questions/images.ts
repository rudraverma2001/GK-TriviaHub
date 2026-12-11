import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import type { RichNode } from '@/features/quizzes/types';

const BUCKET = 'question-images';
const MAX_SIDE = 1280;
const TARGET_BYTES = 100_000;

export const imageUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
}

/** Shrinks a picture to a WebP of about 100 KB so 1 GB of free storage goes a long way. */
export async function resizeToWebp(file: File): Promise<Blob> {
  if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) throw new Error('Please choose a PNG, JPG or WebP picture.');
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  let best: Blob | null = null;
  for (let round = 0; round < 4; round++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.85, 0.7, 0.55, 0.4]) {
      best = await toBlob(canvas, q);
      if (best && best.size <= TARGET_BYTES) return best;
    }
    scale *= 0.75; // still too big: make it smaller and try again
  }
  if (!best || best.size > 400_000) throw new Error('That picture is too large. Try a smaller one.');
  return best;
}

export async function uploadQuestionImage(file: File): Promise<{ path: string; url: string }> {
  const blob = await resizeToWebp(file);
  const path = `${crypto.randomUUID()}.webp`;
  const { error } = await createClient().storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return { path, url: imageUrl(path) };
}

export async function removeImages(paths: string[]) {
  const clean = paths.filter(Boolean);
  if (clean.length) await createClient().storage.from(BUCKET).remove(clean);
}

/** Every uploaded picture used inside a piece of rich text (for cleaning up when a question is deleted). */
export function imagePathsIn(doc: RichNode | null | undefined): string[] {
  const out: string[] = [];
  const prefix = imageUrl('');
  const walk = (n: RichNode) => {
    if (n.type === 'image' && typeof n.attrs?.src === 'string' && n.attrs.src.startsWith(prefix)) out.push(n.attrs.src.slice(prefix.length));
    n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return out;
}

/**
 * Admin clean-up of questions that belong to no quiz any more: the database deletes them
 * (leftovers older than a day, and ones just removed) and hands back their picture records, and this removes the files.
 */
export async function cleanupOrphans(supabase: SupabaseClient) {
  const { data } = await supabase.rpc('cleanup_orphans');
  const rows = (data ?? []) as { image_path: string | null; body: RichNode | null; explanation: RichNode | null }[];
  const paths = rows.flatMap((r) => [r.image_path ?? '', ...imagePathsIn(r.body), ...imagePathsIn(r.explanation)]).filter(Boolean);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}
