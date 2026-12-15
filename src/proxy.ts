import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// บล็อกเส้นทาง /admin โดยตรง — หน้าแอดมินเข้าผ่าน ADMIN_PATH (rewrite ใน next.config.ts) เท่านั้น
// matcher เป็นค่าคงที่ตามที่ Next.js กำหนด (ไม่อ่าน env ได้) จึงครอบเฉพาะ path ที่เปิดเผยอยู่แล้ว
export function proxy(_request: NextRequest) {
  return new NextResponse('Not Found', { status: 404 });
}

export const config = {
  matcher: ['/admin', '/admin/', '/admin/:path*'],
};
