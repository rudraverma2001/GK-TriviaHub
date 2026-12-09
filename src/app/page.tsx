import Link from 'next/link';
import { SITE_NAME } from '@/lib/env';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Temporary home page: proves the site can reach the database. The real home comes next.
export default async function HomePage() {
  const supabase = await createClient();
  const [{ data: user }, { data: quizzes, error }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('quiz_cards').select('id, title, question_count, duration_minutes'),
  ]);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <h1 className="font-display text-4xl font-bold">{SITE_NAME}</h1>
      <p className="text-muted">
        {user.user ? 'You are signed in.' : 'You are browsing as a guest.'}{' '}
        {!user.user && <Link href="/sign-in" className="text-brand underline">Sign in</Link>}
      </p>
      {error ? (
        <p role="alert" className="text-danger">Could not reach the database: {error.message}</p>
      ) : quizzes?.length ? (
        <ul className="flex flex-col gap-2">
          {quizzes.map((q) => (
            <li key={q.id} className="rounded-xl border border-line bg-white p-4">
              {q.title} · {q.question_count} questions · {q.duration_minutes} min
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-line bg-white p-4">No quizzes yet. The database connection works.</p>
      )}
    </main>
  );
}
