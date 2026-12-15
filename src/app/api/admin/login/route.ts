import { NextResponse } from 'next/server';
import { verifySecret, sessionToken, adminCookieHeader } from '@/lib/admin-auth';
import { rateLimit, clientIp } from '@/lib/rate-limit';

// ล็อกชั่วคราวเมื่อกรอก Key ผิดติดกัน — in-memory ต่อ server instance (best-effort)
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60 * 1000; // 10 นาที
const fails = new Map<string, { count: number; lockedUntil: number }>();

function pruneFails() {
  if (fails.size <= 5000) return;
  const now = Date.now();
  for (const [k, v] of fails) {
    if (v.lockedUntil < now && v.count === 0) fails.delete(k);
  }
}

export async function POST(request: Request) {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: 'ระบบแอดมินยังไม่ได้ตั้งค่า' }, { status: 500 });
  }

  const ip = clientIp(request);
  if (!rateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: 'พยายามบ่อยเกินไป ลองใหม่ภายหลัง' }, { status: 429 });
  }

  const rec = fails.get(ip);
  if (rec && rec.lockedUntil > Date.now()) {
    const mins = Math.ceil((rec.lockedUntil - Date.now()) / 60000);
    return NextResponse.json(
      { error: `Key ผิดเกินกำหนด ระบบล็อกชั่วคราว ลองใหม่ใน ${mins} นาที` },
      { status: 429 }
    );
  }

  let body: { secret?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  if (!verifySecret(body.secret)) {
    const count = (rec?.count ?? 0) + 1;
    const locked = count >= MAX_FAILS;
    fails.set(ip, {
      count: locked ? 0 : count,
      lockedUntil: locked ? Date.now() + LOCK_MS : 0,
    });
    pruneFails();
    // หน่วงเวลาตอบกลับเพิ่มขึ้นตามจำนวนครั้งที่ผิด เพื่อชะลอ brute-force
    await new Promise((r) => setTimeout(r, Math.min(400 * count, 4000)));
    return NextResponse.json(
      { error: locked ? 'Key ผิดเกินกำหนด ระบบล็อกชั่วคราว 10 นาที' : 'Key ไม่ถูกต้อง' },
      { status: locked ? 429 : 401 }
    );
  }

  fails.delete(ip);

  const token = sessionToken();
  if (!token) {
    return NextResponse.json({ error: 'ระบบแอดมินยังไม่ได้ตั้งค่า' }, { status: 500 });
  }

  const secure = new URL(request.url).protocol === 'https:';
  return NextResponse.json(
    { ok: true },
    { headers: { 'Set-Cookie': adminCookieHeader(token, secure) } }
  );
}
