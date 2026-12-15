import { NextResponse } from 'next/server';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

// ตั้งค่าตัวเลข page_views ใหม่ทั้งก้อน (ปรับฐานเริ่มต้น)
export async function POST(request: Request) {
  if (!isAdminKeyRequest(request)) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 });
  }

  let body: { page_views?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const value = Math.max(0, Math.trunc(Number(body.page_views)));
  if (!Number.isFinite(value)) {
    return NextResponse.json({ error: 'ตัวเลขไม่ถูกต้อง' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('site_stats')
    .upsert({ id: 'main', page_views: value, updated_at: new Date().toISOString() });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, views: value });
}
