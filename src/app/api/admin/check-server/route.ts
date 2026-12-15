import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { isAdminKeyRequest } from '@/lib/admin-auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

const CHECKED_URL_FIELDS = [
  'banner_url',
  'download_url',
  'website_url',
  'facebook_page_url',
  'facebook_group_url',
] as const;

const TIMEOUT_MS = 8000;

type LinkResult = {
  field: string;
  url: string;
  ok: boolean;
  status?: number;
  finalUrl?: string;
  note?: string;
};

async function checkUrl(rawUrl: string): Promise<LinkResult> {
  // แปลง path ภายในเว็บให้เป็น absolute เพื่อเช็คได้จริง
  const isRelative = rawUrl.startsWith('/');
  const absolute = isRelative
    ? `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}${rawUrl}` || rawUrl
    : rawUrl;

  if (isRelative || !/^https?:\/\//i.test(absolute)) {
    return { field: '', url: rawUrl, ok: true, note: 'ลิงก์ภายในเว็บ — ข้ามการเช็คภายนอก' };
  }

  try {
    // ลอง HEAD ก่อน เร็วกว่า; ถ้าโดน 405/403 ค่อย fallback เป็น GET แบบ range
    let res = await fetch(absolute, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'WZLIST-Bot/1.0 (+link-check)' },
    });
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      res = await fetch(absolute, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          'User-Agent': 'WZLIST-Bot/1.0 (+link-check)',
          Range: 'bytes=0-0',
        },
      });
    }
    return {
      field: '',
      url: absolute,
      ok: res.status < 400,
      status: res.status,
      finalUrl: res.url !== absolute ? res.url : undefined,
    };
  } catch (e) {
    return {
      field: '',
      url: absolute,
      ok: false,
      note: e instanceof Error ? e.message.slice(0, 120) : 'เชื่อมต่อไม่สำเร็จ',
    };
  }
}

// VirusTotal v3 — คืนสรุปสั้นๆ หรือ null ถ้าไม่ได้ตั้งค่า key/เรียกไม่สำเร็จ
async function virusTotalCheck(url: string): Promise<string | null> {
  const apiKey = process.env.VIRUSTOTAL_API_KEY;
  if (!apiKey) return null;

  try {
    const hash = createHash('sha256').update(url).digest('base64url');
    const res = await fetch(`https://www.virustotal.com/api/v3/urls/${hash}`, {
      headers: { 'x-apikey': apiKey },
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 404) {
      // ยังไม่เคยสแกน — ส่งคิวสแกนไว้ก่อน
      await fetch('https://www.virustotal.com/api/v3/urls', {
        method: 'POST',
        headers: { 'x-apikey': apiKey, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `url=${encodeURIComponent(url)}`,
        signal: AbortSignal.timeout(10000),
      }).catch(() => null);
      return 'VirusTotal: ส่งคิวสแกนแล้ว (รอผลครั้งหน้า)';
    }
    if (!res.ok) return `VirusTotal: HTTP ${res.status}`;
    const data = await res.json();
    const stats = data?.data?.attributes?.last_analysis_stats;
    if (stats) {
      const malicious = Number(stats.malicious ?? 0);
      const suspicious = Number(stats.suspicious ?? 0);
      const total =
        Number(stats.malicious ?? 0) +
        Number(stats.suspicious ?? 0) +
        Number(stats.undetected ?? 0) +
        Number(stats.harmless ?? 0) +
        Number(stats.timeout ?? 0);
      return `VirusTotal: ${malicious} malicious / ${suspicious} suspicious / ${total} engines`;
    }
    return 'VirusTotal: ไม่มีข้อมูลสรุป';
  } catch {
    return 'VirusTotal: เชื่อมต่อไม่สำเร็จ';
  }
}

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

  // --- ตรวจลิงก์ทุกฟิลด์ ---
  const results: LinkResult[] = [];
  for (const field of CHECKED_URL_FIELDS) {
    const raw = (server as Record<string, unknown>)[field];
    const url = typeof raw === 'string' ? raw.trim() : '';
    if (!url) continue;
    const r = await checkUrl(url);
    r.field = field;
    results.push(r);
  }

  const failed = results.filter((r) => !r.ok);
  const checkedAt = new Date().toISOString();

  // --- สถานะรวม ---
  let linkStatus: 'ok' | 'warn' | 'fail' = 'ok';
  if (failed.length > 0) {
    // fail ถ้าลิงก์หลัก (download/website) พัง, warn ถ้าเป็น banner/social
    const critical = failed.some((r) => r.field === 'download_url' || r.field === 'website_url');
    linkStatus = critical ? 'fail' : 'warn';
  }

  // --- VirusTotal (เฉพาะลิงก์ download/website ถ้ามี key) ---
  const vtNotes: string[] = [];
  const vtKey = process.env.VIRUSTOTAL_API_KEY;
  if (vtKey) {
    for (const field of ['download_url', 'website_url'] as const) {
      const raw = (server as Record<string, unknown>)[field];
      const url = typeof raw === 'string' ? raw.trim() : '';
      if (!url || !/^https?:\/\//i.test(url)) continue;
      const note = await virusTotalCheck(url);
      if (note) vtNotes.push(`${field}: ${note}`);
    }
  } else {
    vtNotes.push('ยังไม่ได้ตั้งค่า VIRUSTOTAL_API_KEY — ข้ามการสแกนไวรัส');
  }

  // --- บันทึกผลลง DB ---
  const noteParts = [
    ...results.map(
      (r) =>
        `${r.field}: ${r.ok ? `OK (${r.status ?? 'internal'})` : `FAIL (${r.status ?? r.note ?? 'error'})`}`
    ),
    ...vtNotes,
  ];
  const checkNote = noteParts.join(' | ').slice(0, 1800) || 'ไม่มีลิงก์ให้ตรวจ';

  const { error: updateError } = await supabaseAdmin
    .from('servers')
    .update({
      link_status: linkStatus,
      checked_at: checkedAt,
      check_note: checkNote,
      // sync file_status: ถ้าลิงก์หลักพัง → ไม่ใช่ checked
      ...(linkStatus === 'fail' ? { file_status: 'pending' } : {}),
    })
    .eq('id', id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    linkStatus,
    checkedAt,
    results,
    checkNote,
    virusTotalConfigured: Boolean(vtKey),
  });
}
