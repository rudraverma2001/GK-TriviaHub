import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Called once a day by Vercel Cron. A tiny database call keeps the free Supabase project awake.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('ping');
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200 });
}
