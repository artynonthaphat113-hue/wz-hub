import { createHash, timingSafeEqual } from 'crypto';

export const ADMIN_COOKIE = 'wz_admin';

function expectedToken(): string | null {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return null;
  return createHash('sha256').update(`${secret}:wzlist-admin-session`).digest('hex');
}

// Session cookie (ไม่มี Max-Age) — ใช้เฉพาะ maintenance preview บนหน้าเว็บ
// ไม่ได้ใช้ยืนยันสิทธิ์ API แอดมิน (API ใช้ x-admin-key header แทน)
export function adminCookieHeader(token: string, secure: boolean): string {
  return `${ADMIN_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export function clearAdminCookieHeader(): string {
  return `${ADMIN_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

// ตรวจสอบสิทธิ์แอดมินจาก cookie ใน request — ใช้กับทุก /api/admin/* route
export function isAdminRequest(request: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;

  const cookieHeader = request.headers.get('cookie') ?? '';
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`));
  if (!match) return false;

  const expected = expectedToken();
  if (!expected) return false;

  const a = Buffer.from(decodeURIComponent(match[1]));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ตรวจสอบสิทธิ์ API แอดมินจาก x-admin-key header — เทียบ ADMIN_SECRET ทุก request
export function isAdminKeyRequest(request: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;

  const key = request.headers.get('x-admin-key') ?? '';
  if (!key) return false;

  const a = Buffer.from(key);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifySecret(secret: unknown): boolean {
  const expected = process.env.ADMIN_SECRET;
  if (!expected || typeof secret !== 'string' || !secret) return false;

  const a = Buffer.from(secret);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sessionToken(): string | null {
  return expectedToken();
}

// ใช้ใน Server Component — เทียบ cookie token โดยตรง
export function isAdminToken(token: string | null | undefined): boolean {
  const expected = expectedToken();
  if (!expected || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
