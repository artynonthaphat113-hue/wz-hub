import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { rateLimit, clientIp } from '@/lib/rate-limit';

const MAX_NAME = 100;
const MAX_GENRE = 50;
const MAX_DESCRIPTION = 1000;
const MAX_URL = 500;

const URL_FIELDS = [
  'banner_url',
  'download_url',
  'website_url',
  'facebook_page_url',
  'facebook_group_url',
] as const;

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// รับเฉพาะ http/https — คืน null ถ้าว่าง, undefined ถ้าไม่ส่งมา, throw ถ้าลิงก์ไม่ปลอดภัย
function cleanUrl(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return undefined;
  const raw = cleanText(value, MAX_URL);
  if (!raw) return null;

  // อนุญาตลิงก์ภายในเว็บ เช่น /warzth_banner.jpg
  if (raw.startsWith('/')) return raw;

  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('ลิงก์ไม่ถูกต้อง');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://');
  }
  return parsed.toString();
}

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);

    // กันสแปม: ลงเซิร์ฟได้ไม่เกิน 2 ครั้ง/ชั่วโมง ต่อ IP
    if (!rateLimit(`add-server:${ip}`, 2, 60 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'ส่งคำขอบ่อยเกินไป ลองใหม่อีกครั้งในภายหลัง' },
        { status: 429 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
    }

    const name = cleanText(body.name, MAX_NAME);
    if (!name) {
      return NextResponse.json({ error: 'กรุณากรอกชื่อเซิร์ฟเวอร์' }, { status: 400 });
    }

    const genre = cleanText(body.genre, MAX_GENRE) || 'อื่นๆ';
    const description = cleanText(body.description, MAX_DESCRIPTION);
    // ประเทศ/โซน — ค่าว่าง = เซิร์ฟไทย
    const country = cleanText(body.country, 50) || null;

    const urls: Record<string, string | null> = {};
    try {
      for (const field of URL_FIELDS) {
        const v = cleanUrl(body[field]);
        if (v !== undefined) urls[field] = v;
      }
    } catch (e) {
      return NextResponse.json(
        { error: e instanceof Error ? e.message : 'ลิงก์ไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    // รหัสอ้างอิงคำขอสำหรับยืนยันตัวตนกับเพจ
    const requestRef = `REQ-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now().toString(36).slice(-3).toUpperCase()}`;

    // บังคับค่า default ฝั่ง server — กันคนยิง API ตั้งปักหมุด/โหวต/verified เอง
    // เซิร์ฟใหม่จากฟอร์มสาธารณะอยู่ในสถานะรอแอดมินยืนยันตัวตน
    const { error } = await supabaseAdmin.from('servers').insert([
      {
        name,
        genre,
        description: description || 'เซิร์ฟเวอร์เปิดใหม่ พร้อมเข้าเล่น',
        is_official: false,
        is_pinned: false,
        is_verified: false,
        file_status: 'pending',
        country,
        request_ref: requestRef,
        pin_order: 99,
        is_online: true,
        online_players: '0',
        votes: 0,
        ...urls,
      },
    ]);

    if (error) {
      return NextResponse.json({ error: `ลงเซิร์ฟไม่สำเร็จ: ${error.message}` }, { status: 500 });
    }

    return NextResponse.json({ ok: true, requestRef });
  } catch {
    return NextResponse.json({ error: 'เกิดข้อผิดพลาดภายในระบบ' }, { status: 500 });
  }
}
