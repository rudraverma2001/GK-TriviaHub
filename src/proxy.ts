import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { GUEST_COOKIE } from '@/lib/guest';

// Keeps the sign-in session fresh on every page request, and decides where visitors land:
// someone who just arrived (not signed in, not a guest) starts on the sign-in page, and someone already signed in skips it.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (items) => {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims(); // checks the token here and refreshes it when it is about to expire
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;

  const go = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c)); // keep any refreshed sign-in cookies
    return redirect;
  };
  if (pathname === '/' && !signedIn && !request.cookies.has(GUEST_COOKIE)) return go('/sign-in');
  if (pathname === '/sign-in' && signedIn) return go('/');
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/ping|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)'],
};
