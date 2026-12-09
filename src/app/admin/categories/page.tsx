import { NamedListPanel, type NamedItem } from '@/features/taxonomy/NamedListPanel';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Categories & tags' };

export default async function CategoriesPage() {
  const supabase = await createClient();
  const [cats, tags, cols] = await Promise.all([
    supabase.from('categories').select('id, name, questions(count)').order('name'),
    supabase.from('tags').select('id, name, question_tags(count)').order('name'),
    supabase.from('collections').select('id, name, position, quizzes(count)').order('position').order('name'),
  ]);
  const count = (row: Record<string, unknown>, key: string) =>
    ((row[key] as { count: number }[] | undefined)?.[0]?.count ?? 0);

  const categories: NamedItem[] = (cats.data ?? []).map((r) => ({ id: r.id, name: r.name, count: count(r, 'questions') }));
  const tagItems: NamedItem[] = (tags.data ?? []).map((r) => ({ id: r.id, name: r.name, count: count(r, 'question_tags') }));
  const collections: NamedItem[] = (cols.data ?? []).map((r) => ({ id: r.id, name: r.name, position: r.position, count: count(r, 'quizzes') }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-bold sm:text-[32px]">Categories, tags and collections</h1>
        <p className="max-w-3xl text-[15px] text-muted">
          Categories and tags work separately: any tag can go with any category, and changing a question&apos;s category keeps its tags.
          Collections group quizzes on the home page. Every quiz also appears under &ldquo;All&rdquo; automatically.
        </p>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <NamedListPanel table="categories" title="Categories" countLabel="questions" items={categories} maxLength={60}
          hint="A subject for a question, like Science or History."
          deleteWarning="Questions in this category keep existing but will have no category." />
        <NamedListPanel table="tags" title="Tags" countLabel="questions" items={tagItems} maxLength={40}
          hint="Free-form labels for finding questions, like cricket or cold-war."
          deleteWarning="This tag will be removed from every question that uses it." />
        <NamedListPanel table="collections" title="Collections" countLabel="quizzes" items={collections} maxLength={40} reorder
          hint="Tabs on the home page, like Short quiz or Long quiz. Use the arrows to set their order."
          deleteWarning="Quizzes in this collection stay released and still show under All." />
      </div>
    </div>
  );
}
