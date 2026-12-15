import { NextResponse } from 'next/server';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { CHECKED_URL_FIELDS, runServerCheckAndSave } from '@/lib/link-check';

const TEXT_LIMITS: Record<string, number> = {
  name: 100,
  genre: 50,
  description: 1000,
  ip_address: 50,
  guide_text: 2000,
  country: 50,
};

const FILE_STATUSES = new Set(['pending', 'checked']);

const URL_FIELDS = [
  'banner_url',
  'download_url',
  'website_url',
  'facebook_page_url',
  'facebook_group_url',
  'page_url',
  'group_url',
] as const;

const BOOL_FIELDS = ['is_official', 'is_pinned', 'is_online', 'show_players', 'is_verified'] as const;
const NUM_FIELDS = ['pin_order', 'port', 'votes'] as const;
const ALL_FIELDS = new Set<string>([
  ...Object.keys(TEXT_LIMITS),
  ...URL_FIELDS,
  ...BOOL_FIELDS,
  ...NUM_FIELDS,
  'code',
  'online_players',
  'request_ref',
  'file_status',
]);

function unauthorized() {
  return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 });
}

function cleanValue(field: string, value: unknown): unknown {
  if (value === null) return null;

  if (BOOL_FIELDS.includes(field as (typeof BOOL_FIELDS)[number])) {
    return Boolean(value);
  }
  if (NUM_FIELDS.includes(field as (typeof NUM_FIELDS)[number])) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }
  if (URL_FIELDS.includes(field as (typeof URL_FIELDS)[number]) || field === 'banner_url') {
    const raw = typeof value === 'string' ? value.trim().slice(0, 500) : '';
    if (!raw) return null;
    // อนุญาตลิงก์ภายในเว็บ เช่น /warzth_banner.jpg
    if (raw.startsWith('/')) return raw;
    const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const u = new URL(withScheme);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      return u.toString();
    } catch {
      return null;
    }
  }

  // file_status รับเฉพาะค่าใน whitelist
  if (field === 'file_status') {
    return FILE_STATUSES.has(String(value)) ? String(value) : 'pending';
  }

  // online_players เป็น text — รับเฉพาะตัวเลข จุลภาค จุด และเครื่องหมาย +
  if (field === 'online_players') {
    const raw = typeof value === 'string' || typeof value === 'number'
      ? String(value).trim().slice(0, 50)
      : '';
    return raw.replace(/[^\d,.\s+]/g, '');
  }

  const max = TEXT_LIMITS[field] ?? (field === 'code' ? 100 : 200);
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function pickFields(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (ALL_FIELDS.has(key)) out[key] = cleanValue(key, value);
  }
  return out;
}

export async function GET(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  const { data, error } = await supabaseAdmin
    .from('servers')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('pin_order', { ascending: true })
    .order('votes', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ servers: data ?? [] });
}

export async function POST(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  if (!name) {
    return NextResponse.json({ error: 'กรุณากรอกชื่อเซิร์ฟเวอร์' }, { status: 400 });
  }

  const fields = pickFields(body);
  const { data: inserted, error } = await supabaseAdmin
    .from('servers')
    .insert([{ name, ...fields }])
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // บันทึกเสร็จ → ตรวจลิงก์อัตโนมัติและปรับสถานะ (file_status/link_status)
  let autoCheck = null;
  if (inserted) {
    autoCheck = await runServerCheckAndSave(
      inserted.id,
      inserted as Record<string, unknown>
    );
  }

  return NextResponse.json({ ok: true, autoCheck });
}

export async function PATCH(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id : '';
  if (!id) {
    return NextResponse.json({ error: 'ไม่พบรหัสเซิร์ฟเวอร์' }, { status: 400 });
  }

  const fields = pickFields(body);
  delete (fields as Record<string, unknown>).id;

  if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 100);
    if (name) fields.name = name;
  }

  const { error } = await supabaseAdmin.from('servers').update(fields).eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // ถ้าฟอร์มส่งฟิลด์ลิงก์มาด้วย (เช่นบันทึกฟอร์มเต็ม) → ตรวจลิงก์อัตโนมัติ
  // quickPatch (ปักหมุด/อนุมัติ/สถานะ) ไม่มี URL field → ข้าม ไม่ให้ช้าลง
  const touchedUrl = CHECKED_URL_FIELDS.some((f) => f in fields);
  let autoCheck = null;
  if (touchedUrl) {
    const { data: updated } = await supabaseAdmin
      .from('servers')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (updated) {
      autoCheck = await runServerCheckAndSave(id, updated as Record<string, unknown>);
    }
  }

  return NextResponse.json({ ok: true, autoCheck });
}

export async function DELETE(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  let body: { id?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id : '';
  if (!id) {
    return NextResponse.json({ error: 'ไม่พบรหัสเซิร์ฟเวอร์' }, { status: 400 });
  }

  const { error } = await supabaseAdmin.from('servers').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
