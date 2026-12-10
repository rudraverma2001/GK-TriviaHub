import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Where the email links (confirm account, reset password) send people back to. Swaps the one-time code for a session.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  if (searchParams.get('error')) return NextResponse.redirect(`${origin}/sign-in?error=link`);
  const next = searchParams.get('next') ?? '/';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
  }
  // The code can only be swapped in the browser that asked for it. When someone opens the email on
  // another device or app, their email is still confirmed, so send them to sign in.
  return NextResponse.redirect(`${origin}/sign-in?notice=confirmed`);
}
