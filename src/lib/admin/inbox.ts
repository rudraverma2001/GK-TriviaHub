import type { SupabaseClient } from '@supabase/supabase-js';

export type AdminInbox = { openChallenges: number; unreadFeedback: number; total: number };

/** Things waiting for the admin: challenges not yet decided and feedback not yet read. */
export async function getAdminInbox(supabase: SupabaseClient): Promise<AdminInbox> {
  const [challenges, feedback] = await Promise.all([
    supabase.from('challenges').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('feedback').select('id', { count: 'exact', head: true }).is('read_at', null),
  ]);
  const openChallenges = challenges.count ?? 0;
  const unreadFeedback = feedback.count ?? 0;
  return { openChallenges, unreadFeedback, total: openChallenges + unreadFeedback };
}
