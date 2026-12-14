import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const VOTE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 1 โหวต ต่อเซิร์ฟ ต่อ IP ต่อ 24 ชม.
const MAX_BODY = 200;

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);

    let body: { serverId?: unknown };
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) {
        return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
      }
      body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
    }

    const serverId = typeof body.serverId === 'string' ? body.serverId.trim() : '';
    if (!serverId || serverId.length > 64) {
      return NextResponse.json({ error: 'ไม่พบเซิร์ฟเวอร์' }, { status: 400 });
    }

    // กันโหวตซ้ำ: 1 ครั้งต่อเซิร์ฟเวอร์ต่อ IP ต่อ 24 ชั่วโมง + กันยิงถล่ม 30 ครั้ง/ชม.
    if (!rateLimit(`vote:${ip}:${serverId}`, 1, VOTE_COOLDOWN_MS)) {
      return NextResponse.json(
        { error: 'คุณโหวตเซิร์ฟเวอร์นี้ไปแล้ว ลองใหม่ได้ในอีก 24 ชั่วโมง' },
        { status: 429 }
      );
    }
    if (!rateLimit(`vote-ip:${ip}`, 30, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'โหวตถี่เกินไป ลองใหม่ภายหลัง' }, { status: 429 });
    }

    const { data: server, error: fetchError } = await supabaseAdmin
      .from('servers')
      .select('id, votes')
      .eq('id', serverId)
      .single();

    if (fetchError || !server) {
      return NextResponse.json({ error: 'ไม่พบเซิร์ฟเวอร์' }, { status: 404 });
    }

    const { error: updateError } = await supabaseAdmin
      .from('servers')
      .update({ votes: (server.votes ?? 0) + 1 })
      .eq('id', serverId);

    if (updateError) {
      return NextResponse.json({ error: 'โหวตไม่สำเร็จ ลองใหม่อีกครั้ง' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, votes: (server.votes ?? 0) + 1 });
  } catch {
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดภายในระบบ' }, { status: 500 });
  }
}
