import { NextResponse } from 'next/server';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

function unauthorized() {
  return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 });
}

export async function GET(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  const { data, error } = await supabaseAdmin
    .from('gift_codes')
    .select('*, servers(name)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ codes: data ?? [] });
}

// เพิ่มได้หลายโค้ดต่อรอบ: { server_id, codes: string[] หรือ string คั่นบรรทัด, description? }
export async function POST(request: Request) {
  if (!isAdminKeyRequest(request)) return unauthorized();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const serverId = typeof body.server_id === 'string' ? body.server_id : '';
  if (!serverId) {
    return NextResponse.json({ error: 'กรุณาเลือกเซิร์ฟเวอร์' }, { status: 400 });
  }

  const rawCodes = Array.isArray(body.codes) ? body.codes : String(body.codes ?? '');
  const codeList = (Array.isArray(rawCodes) ? rawCodes : String(rawCodes).split(/[\n,]+/))
    .map((c) => String(c).trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 50);

  if (codeList.length === 0) {
    return NextResponse.json({ error: 'กรุณากรอกโค้ดอย่างน้อย 1 รายการ' }, { status: 400 });
  }

  const description =
    typeof body.description === 'string' ? body.description.trim().slice(0, 500) : '';

  // ลอง insert หลาย variant — รองรับตารางที่มีคอลัมน์ code / code_string / ทั้งคู่
  const variants: Record<string, unknown>[][] = [
    // ทั้งสองคอลัมน์ (ค่าเดียวกัน)
    codeList.map((code) => ({
      server_id: serverId,
      code,
      code_string: code,
      description,
    })),
    // มีเฉพาะ code
    codeList.map((code) => ({ server_id: serverId, code, description })),
    // มีเฉพาะ code_string
    codeList.map((code) => ({ server_id: serverId, code_string: code, description })),
  ];

  let lastError: { message: string } | null = null;
  for (const rows of variants) {
    const { error } = await supabaseAdmin.from('gift_codes').insert(rows);
    if (!error) {
      return NextResponse.json({ ok: true, count: rows.length });
    }
    lastError = error;
  }

  return NextResponse.json(
    { error: lastError?.message ?? 'เพิ่มโค้ดไม่สำเร็จ' },
    { status: 500 }
  );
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
    return NextResponse.json({ error: 'ไม่พบรหัสโค้ด' }, { status: 400 });
  }

  const { error } = await supabaseAdmin.from('gift_codes').delete().eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
