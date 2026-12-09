import { createClient } from '@/lib/supabase/server';

/** Lists the quiz builder needs on every page: categories, collections, tags and the default "may change" note. */
export async function loadBuilderLookups() {
  const supabase = await createClient();
  const [cats, cols, tags, setting] = await Promise.all([
    supabase.from('categories').select('id, name').order('name'),
    supabase.from('collections').select('id, name').order('position').order('name'),
    supabase.from('tags').select('id, name').order('name'),
    supabase.from('app_settings').select('value').eq('key', 'time_sensitive_default_note').maybeSingle(),
  ]);
  return {
    categories: cats.data ?? [], collections: cols.data ?? [], tags: tags.data ?? [],
    defaultNote: String(setting.data?.value ?? ''),
  };
}
