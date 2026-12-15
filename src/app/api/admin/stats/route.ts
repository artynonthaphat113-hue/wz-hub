import { NextResponse } from 'next/server';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET(request: Request) {
  if (!isAdminKeyRequest(request)) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 });
  }

  const countOpts = { count: 'exact' as const, head: true };

  const [total, pinned, official, votesRes, codesRes, viewsRes] = await Promise.all([
    supabaseAdmin.from('servers').select('*', countOpts),
    supabaseAdmin.from('servers').select('*', { ...countOpts, count: 'exact' }).eq('is_pinned', true),
    supabaseAdmin.from('servers').select('*', countOpts).eq('is_official', true),
    supabaseAdmin.from('servers').select('votes'),
    supabaseAdmin.from('gift_codes').select('*', countOpts),
    supabaseAdmin.from('site_stats').select('page_views').eq('id', 'main').maybeSingle(),
  ]);

  const totalVotes = (votesRes.data ?? []).reduce(
    (sum, row) => sum + (Number(row.votes) || 0),
    0
  );

  return NextResponse.json({
    totalServers: total.count ?? 0,
    pinned: pinned.count ?? 0,
    official: official.count ?? 0,
    totalVotes,
    totalCodes: codesRes.count ?? 0,
    pageViews: Number(viewsRes.data?.page_views ?? 0),
  });
}
