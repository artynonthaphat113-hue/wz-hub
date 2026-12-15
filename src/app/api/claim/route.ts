import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`claim:${ip}`, 60, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'ส่งคำขอถี่เกินไป กรุณาลองใหม่ภายหลัง' }, { status: 429 });
  }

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

  // วิธีหลัก: RPC atomic increment (ทำงานได้ทั้ง anon key และ service role)
  const { data: rpcData, error: rpcError } = await supabaseAdmin.rpc(
    'increment_gift_claim',
    { p_id: id }
  );

  if (!rpcError) {
    if (rpcData === null || rpcData === undefined) {
      return NextResponse.json({ error: 'ไม่พบโค้ดนี้' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, claimCount: Number(rpcData) });
  }

  // Fallback: อ่าน-แก้เอง (ใช้ได้เฉพาะเมื่อมี service role key)
  const { data: row, error: readError } = await supabaseAdmin
    .from('gift_codes')
    .select('id, claim_count')
    .eq('id', id)
    .maybeSingle();

  if (readError) {
    return NextResponse.json({ error: readError.message }, { status: 500 });
  }
  if (!row) {
    return NextResponse.json({ error: 'ไม่พบโค้ดนี้' }, { status: 404 });
  }

  const next = (row.claim_count ?? 0) + 1;
  const { error: updateError } = await supabaseAdmin
    .from('gift_codes')
    .update({ claim_count: next })
    .eq('id', id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, claimCount: next });
}
