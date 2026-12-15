import { NextResponse } from 'next/server';
import { verifySecret, sessionToken, adminCookieHeader } from '@/lib/admin-auth';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export async function POST(request: Request) {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: 'ระบบแอดมินยังไม่ได้ตั้งค่า' }, { status: 500 });
  }

  const ip = clientIp(request);
  if (!rateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: 'พยายามบ่อยเกินไป ลองใหม่ภายหลัง' }, { status: 429 });
  }

  let body: { secret?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  if (!verifySecret(body.secret)) {
    // หน่วงเวลานิดหน่อยเพื่อชะลอการเดารหัส (brute-force)
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ error: 'Key ไม่ถูกต้อง' }, { status: 401 });
  }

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
