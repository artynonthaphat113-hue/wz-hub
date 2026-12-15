import { createHash, timingSafeEqual } from 'crypto';

export const ADMIN_COOKIE = 'wz_admin';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 วัน

function expectedToken(): string | null {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return null;
  return createHash('sha256').update(`${secret}:wzlist-admin-session`).digest('hex');
}

export function adminCookieHeader(token: string, secure: boolean): string {
  return `${ADMIN_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${MAX_AGE}${secure ? '; Secure' : ''}`;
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
