import { NextResponse } from 'next/server';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

const ALLOWED_KEYS = new Set([
  'upcoming_enabled',
  'upcoming_count',
  'upcoming_genres',
  'upcoming_message',
  'upcoming_image',
  'maintenance_enabled',
  'maintenance_message',
  'maintenance_admin_preview',
  'cursor_theme',
]);

const CURSOR_THEMES = new Set(['default', 'bolt-cyan', 'bolt-violet']);

function unauthorized() {
  return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 });
}

// GET — ดึง settings ทั้งหมด (สำหรับฟอร์มแอดมิน)
export async function GET(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  const { data, error } = await supabaseAdmin.from('site_settings').select('key, value');
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const settings: Record<string, string> = {};
  for (const row of data ?? []) {
    settings[(row as { key: string }).key] = (row as { value?: string }).value ?? '';
  }
  return NextResponse.json({ settings });
}

// POST — บันทึก settings แบบ key-value { upcoming_enabled: '1', ... }
export async function POST(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const rows: { key: string; value: string; updated_at: string }[] = [];
  const now = new Date().toISOString();

  for (const [key, raw] of Object.entries(body)) {
    if (!ALLOWED_KEYS.has(key)) continue;
    let value = '';
    if (key === 'upcoming_enabled' || key === 'maintenance_enabled') {
      value = raw === true || raw === '1' || raw === 'true' || raw === 1 ? '1' : '0';
    } else if (key === 'upcoming_count') {
      const n = Math.max(0, Math.min(99, Math.trunc(Number(raw)) || 0));
      value = String(n);
    } else if (key === 'cursor_theme') {
      value = typeof raw === 'string' && CURSOR_THEMES.has(raw) ? raw : 'default';
    } else {
      value = typeof raw === 'string' ? raw.trim().slice(0, 500) : String(raw ?? '').slice(0, 500);
    }
    rows.push({ key, value, updated_at: now });
  }

  if (rows.length === 0) {
    return NextResponse.json({ error: 'ไม่มีค่าที่ถูกต้องให้บันทึก' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('site_settings')
    .upsert(rows, { onConflict: 'key' });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
