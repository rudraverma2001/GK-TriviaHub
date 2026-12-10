import type { SupabaseClient } from '@supabase/supabase-js';
import { PROOF_BUCKET } from '@/features/challenges/proofs';

/**
 * Deletes resolved challenges (all of them, or only the ones past their 24 hours) and then their proof files.
 * The database returns the file paths because only the Storage service can delete the files themselves.
 */
export async function purgeResolvedChallenges(supabase: SupabaseClient, all: boolean): Promise<{ deleted: number; error?: string }> {
  const { data, error } = await supabase.rpc('purge_resolved_challenges', { p_all: all });
  if (error) return { deleted: 0, error: error.message };
  const result = data as { deleted: number; paths: string[] };
  if (result.paths.length) await supabase.storage.from(PROOF_BUCKET).remove(result.paths);
  return { deleted: result.deleted };
}
