import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { env } from '@/lib/env';

// For server components, route handlers and actions. Acts as the signed-in user (or a guest).
export const createClient = cache(async () => {
  const store = await cookies();
  return createServerClient(env.supabaseUrl(), env.supabaseKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // called from a server component: the proxy refreshes the session instead
        }
      },
    },
  });
});

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Who is signed in. Checks the sign-in token on the server itself (fast, no call to Supabase),
 * and falls back to asking Supabase if that is not possible. Shared by the header and the page.
 */
export const getAuthUser = cache(async (supabase: Client) => {
  const { data: claims } = await supabase.auth.getClaims();
  if (claims?.claims?.sub) {
    return { data: { user: { id: claims.claims.sub as string, email: (claims.claims.email as string | undefined) ?? null } } };
  }
  const { data } = await supabase.auth.getUser();
  return { data: { user: data.user ? { id: data.user.id, email: data.user.email ?? null } : null } };
});
