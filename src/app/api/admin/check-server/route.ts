import { NextResponse } from 'next/server';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { checkServerLinks, runServerCheckAndSave } from '@/lib/link-check';

export async function POST(request: Request) {
  if (!isAdminKeyRequest(request)) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 401 });
  }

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

  const { data: server, error: fetchError } = await supabaseAdmin
    .from('servers')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (fetchError || !server) {
    return NextResponse.json({ error: 'ไม่พบเซิร์ฟเวอร์นี้' }, { status: 404 });
  }

  const result = await checkServerLinks(server as Record<string, unknown>);
  const saved = await runServerCheckAndSave(id, server as Record<string, unknown>);

  if (!saved) {
    return NextResponse.json({ error: 'บันทึกผลการตรวจไม่สำเร็จ' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    linkStatus: result.linkStatus,
    checkedAt: result.checkedAt,
    results: result.results,
    checkNote: result.checkNote,
    virusTotalConfigured: result.virusTotalConfigured,
  });
}
