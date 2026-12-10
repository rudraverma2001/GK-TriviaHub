import { resizeToWebp } from '@/features/questions/images';
import { createClient } from '@/lib/supabase/client';

export const PROOF_BUCKET = 'challenge-proofs';
export const MAX_PROOF_FILES = 3;
export const MAX_PROOF_BYTES = 2 * 1024 * 1024;

export type ProofFile = { path: string; mime: string; size: number };

/** A picture is shrunk to WebP. A PDF is kept as it is, if it is under 2 MB. Anything else is refused. */
async function prepare(file: File): Promise<{ blob: Blob; mime: string; ext: string }> {
  if (file.type === 'application/pdf') {
    if (file.size > MAX_PROOF_BYTES) throw new Error(`${file.name} is bigger than 2 MB.`);
    return { blob: file, mime: 'application/pdf', ext: 'pdf' };
  }
  if (/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
    const blob = await resizeToWebp(file);
    if (blob.size > MAX_PROOF_BYTES) throw new Error(`${file.name} is too large even after shrinking.`);
    return { blob, mime: 'image/webp', ext: 'webp' };
  }
  throw new Error(`${file.name}: only pictures (PNG, JPG, WebP) and PDFs are allowed.`);
}

/** Uploads proof files into the learner's own folder. If one fails, the ones already sent are removed again. */
export async function uploadProofs(userId: string, files: File[]): Promise<ProofFile[]> {
  const storage = createClient().storage.from(PROOF_BUCKET);
  const done: ProofFile[] = [];
  try {
    for (const file of files) {
      const { blob, mime, ext } = await prepare(file);
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await storage.upload(path, blob, { contentType: mime });
      if (error) throw new Error(error.message);
      done.push({ path, mime, size: blob.size });
    }
    return done;
  } catch (e) {
    if (done.length) await storage.remove(done.map((d) => d.path));
    throw e;
  }
}

export async function removeProofs(paths: string[]) {
  if (paths.length) await createClient().storage.from(PROOF_BUCKET).remove(paths);
}
