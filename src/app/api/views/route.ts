import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const ROW_ID = 'main';

// GET /api/views — ดึงยอดผู้เข้าชมปัจจุบัน (public)
export async function GET() {
  const { data, error } = await supabaseAdmin
    .from('site_stats')
    .select('page_views')
    .eq('id', ROW_ID)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ views: Number(data?.page_views ?? 0) });
}

// POST /api/views — บวกยอด +1 (rate limit 1 ครั้ง/30 นาที/IP กันสปิ้นรีเฟรช)
export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`view:${ip}`, 1, 30 * 60 * 1000)) {
    return NextResponse.json({ error: 'นับซ้ำเร็วเกินไป' }, { status: 429 });
  }

  const { data, error } = await supabaseAdmin.rpc('increment_page_views');

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, views: Number(data ?? 0) });
}
