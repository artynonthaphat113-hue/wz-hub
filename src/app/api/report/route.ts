import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const REASONS = new Set([
  'found_suspicious_file',
  'broken_download_link',
  'incorrect_info',
  'other',
]);

const REASON_LABELS: Record<string, string> = {
  found_suspicious_file: 'พบไฟล์ต้องสงสัย/ไวรัส',
  broken_download_link: 'ลิงก์ดาวน์โหลดเสีย',
  incorrect_info: 'ข้อมูลไม่ถูกต้อง',
  other: 'อื่นๆ',
};

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!rateLimit(`report:${ip}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'ส่งรายงานถี่เกินไป กรุณาลองใหม่ภายหลัง' }, { status: 429 });
  }

  let body: { server_id?: unknown; reason?: unknown; detail?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const serverId = typeof body.server_id === 'string' ? body.server_id.trim() : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  const detail = typeof body.detail === 'string' ? body.detail.trim().slice(0, 500) : '';

  if (!serverId || serverId.length > 64) {
    return NextResponse.json({ error: 'ไม่พบเซิร์ฟเวอร์ที่ต้องการรายงาน' }, { status: 400 });
  }
  if (!REASONS.has(reason)) {
    return NextResponse.json({ error: 'กรุณาเลือกเหตุผลการรายงาน' }, { status: 400 });
  }

  // ตรวจว่า server_id มีจริง
  const { data: srv } = await supabaseAdmin
    .from('servers')
    .select('id')
    .eq('id', serverId)
    .maybeSingle();
  if (!srv) {
    return NextResponse.json({ error: 'ไม่พบเซิร์ฟเวอร์นี้' }, { status: 404 });
  }

  const { error } = await supabaseAdmin.from('server_reports').insert([
    {
      server_id: serverId,
      reason: REASON_LABELS[reason],
      detail: detail || null,
    },
  ]);

  if (error) {
    return NextResponse.json({ error: `ส่งรายงานไม่สำเร็จ: ${error.message}` }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
