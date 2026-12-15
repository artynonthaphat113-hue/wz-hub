import { supabase } from '@/lib/supabase';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  ArrowLeft,
  Users,
  ThumbsUp,
  Pin,
  Shield,
  ShieldCheck,
  Globe,
} from 'lucide-react';
import { VoteButtons } from './vote-buttons';
import { ReportButton } from './report-button';
import SafeImage from '@/components/SafeImage';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { ADMIN_COOKIE, isAdminToken } from '@/lib/admin-auth';

interface Server {
  id: string;
  name: string;
  genre: string;
  is_official: boolean;
  is_pinned: boolean;
  is_online: boolean;
  online_players?: string | number | null;
  show_players?: boolean;
  votes: number;
  is_verified?: boolean;
  country?: string | null;
  file_status?: string | null;
  link_status?: string | null;
  description: string;
  banner_url?: string | null;
  code?: string | null;
  download_url?: string | null;
  website_url?: string | null;
  facebook_page_url?: string | null;
  facebook_group_url?: string | null;
  page_url?: string | null;
  group_url?: string | null;
}

// ตัดช่องว่าง + เติม https:// ให้อัตโนมัติถ้าลิงก์ไม่มี scheme
function normalizeUrl(value?: string | null): string | null {
  const raw = (value ?? '').trim();
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

// แสดงจำนวนผู้เล่นเฉพาะเมื่อเปิด show_players และค่าไม่ว่าง/ไม่ใช่ "0"
function hasVisiblePlayers(srv: { show_players?: boolean; online_players?: string | number | null }) {
  if (srv.show_players === false) return false;
  const v = String(srv.online_players ?? '').trim();
  return v !== '' && v !== '0';
}

function siteBase() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'https://wzlist.th';
}

function absoluteUrl(url?: string | null): string {
  const raw = (url ?? '').trim();
  if (!raw) return `${siteBase()}/warzth_banner.jpg`;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${siteBase()}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { data } = await supabase
    .from('servers')
    .select('name, description, banner_url, is_verified')
    .eq('id', id)
    .maybeSingle();

  if (!data || (data as { is_verified?: boolean }).is_verified === false) {
    return { title: 'ไม่พบเซิร์ฟเวอร์ | WZLIST.TH' };
  }

  const server = data as { name: string; description?: string | null; banner_url?: string | null };
  const title = `${server.name} | WZLIST.TH`;
  const description =
    (server.description ?? '').trim().slice(0, 160) ||
    `ดูรายละเอียด รับโค้ด และโหวตเซิร์ฟเวอร์ ${server.name} บน WZLIST.TH`;
  const image = absoluteUrl(server.banner_url || '/warzth_banner.jpg');

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      images: [{ url: image }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

async function ServerContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const { data, error } = await supabase
    .from('servers')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) {
    notFound();
  }

  const server = data as Server;

  // เซิร์ฟเวอร์ที่รอแอดมินยืนยันตัวตนจะยังไม่แสดง publicly
  if (server.is_verified === false) {
    notFound();
  }

  // Maintenance mode — ถ้าแอดมินเปิดอยู่ แสดงหน้าแจ้งปิดปรับปรุงแทน
  const { data: settingRows } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', ['maintenance_enabled', 'maintenance_message']);
  const settingsMap: Record<string, string> = {};
  for (const row of settingRows ?? []) {
    const r = row as { key?: string; value?: string };
    if (r.key) settingsMap[r.key] = r.value ?? '';
  }
  const maintOn = ['1', 'true'].includes(
    String(settingsMap.maintenance_enabled ?? '').toLowerCase()
  );
  const maintPreviewOn = ['1', 'true'].includes(
    String(settingsMap.maintenance_admin_preview ?? '').toLowerCase()
  );
  // แอดมินที่ล็อกอิน + เปิดโหมดดูตัวอย่าง → เห็นหน้าเว็บปกติ
  let adminPreview = false;
  if (maintOn && maintPreviewOn) {
    const store = await cookies();
    adminPreview = isAdminToken(store.get(ADMIN_COOKIE)?.value);
  }
  if (maintOn && !adminPreview) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-10 text-center space-y-3">
        <Shield className="w-10 h-10 text-red-500 mx-auto" />
        <h1 className="text-xl font-extrabold text-white">ระบบกำลังอัปเดต</h1>
        <p className="text-sm text-zinc-400">
          {settingsMap.maintenance_message?.trim() ||
            'ขออภัยในความไม่สะดวก ขณะนี้ WZLIST.TH กำลังอยู่ระหว่างการอัปเดตระบบ กรุณากลับมาใหม่ในอีกสักครู่ครับ'}
        </p>
      </div>
    );
  }

  // ดึง Gift Codes ของเซิร์ฟเวอร์นี้ (รองรับทั้งคอลัมน์ code และ code_string)
  const { data: giftRows } = await supabase
    .from('gift_codes')
    .select('*')
    .eq('server_id', server.id);

  const giftCodes = (giftRows ?? [])
    .map((row) => {
      const r = row as { id?: string; code?: string | null; code_string?: string | null; description?: string | null };
      const code = (r.code ?? r.code_string ?? '').trim();
      return code ? { id: r.id ?? code, code, description: r.description ?? null } : null;
    })
    .filter((c): c is { id: string; code: string; description: string | null } => c !== null);

  return (
    <>
      {/* Banner */}
      <div className="relative h-56 sm:h-72 w-full bg-zinc-800 rounded-2xl overflow-hidden border border-zinc-800 mb-6">
        <SafeImage
          src={server.banner_url || '/warzth_banner.jpg'}
          alt={server.name}
          className="w-full h-full object-cover"
        />

        <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
          {server.is_pinned && (
            <span className="bg-red-500 text-white text-xs font-extrabold px-2.5 py-1 rounded flex items-center gap-1">
              <Pin className="w-3 h-3" /> ปักหมุด
            </span>
          )}
          {server.is_official && (
            <span className="bg-blue-600 text-white text-xs font-bold px-2.5 py-1 rounded">
              Official
            </span>
          )}
          <span className="bg-zinc-950/85 text-zinc-200 text-xs px-2.5 py-1 rounded">
            {server.genre || 'อื่นๆ'}
          </span>
          {server.country && server.country.trim() && !['ไทย', 'th', 'thailand'].includes(server.country.trim().toLowerCase()) && (
            <span className="bg-sky-500 text-zinc-950 text-xs font-bold px-2.5 py-1 rounded flex items-center gap-1">
              <Globe className="w-3 h-3" /> {server.country.trim()}
            </span>
          )}
          {server.file_status === 'checked' ? (
            <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded">
              ตรวจไฟล์แล้ว
            </span>
          ) : (
            <span className="bg-amber-500 text-zinc-950 text-xs font-bold px-2.5 py-1 rounded">
              รอตรวจสอบ
            </span>
          )}
          {server.link_status === 'warn' && (
            <span className="bg-amber-600 text-white text-xs font-bold px-2.5 py-1 rounded">
              ลิงก์มีปัญหาเล็กน้อย
            </span>
          )}
          {server.link_status === 'fail' && (
            <span className="bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded">
              ลิงก์หลักใช้งานไม่ได้
            </span>
          )}
        </div>

        <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-zinc-950/85 px-3 py-1.5 rounded-full text-xs">
          <span
            className={`w-2 h-2 rounded-full ${
              server.is_online ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'
            }`}
          />
          <span className={server.is_online ? 'text-emerald-400' : 'text-red-400'}>
            {server.is_online ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {/* ข้อมูลเซิร์ฟ */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
              {server.name}
              <Shield className="w-5 h-5 text-red-500" />
            </h1>
            <p className="text-zinc-400 text-sm mt-1">{server.genre || 'อื่นๆ'}</p>
          </div>

          <div className="flex items-center gap-5 text-sm text-zinc-300">
            {hasVisiblePlayers(server) && (
              <span className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-400" />
                {String(server.online_players)} คนเล่น
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <ThumbsUp className="w-4 h-4 text-red-400" />
              {(server.votes ?? 0).toLocaleString()} โหวต
            </span>
          </div>
        </div>

        <div className="border-t border-zinc-800 pt-4 mb-6">
          <p className="text-zinc-300 text-sm leading-relaxed whitespace-pre-line">
            {server.description || 'ยังไม่มีรายละเอียด'}
          </p>
        </div>

        <VoteButtons
          serverId={server.id}
          initialVotes={server.votes ?? 0}
          code={server.code ?? null}
          giftCodes={giftCodes}
          downloadUrl={normalizeUrl(server.download_url)}
          pageUrl={normalizeUrl(server.facebook_page_url ?? server.page_url)}
          groupUrl={normalizeUrl(server.facebook_group_url ?? server.group_url)}
          websiteUrl={normalizeUrl(server.website_url)}
        />

        <div className="mt-3">
          <ReportButton serverId={server.id} />
        </div>
      </div>

      {/* จุดยืนด้านความปลอดภัย */}
      <div className="mt-4 flex items-start gap-2.5 bg-emerald-950/40 border border-emerald-500/30 rounded-xl px-4 py-3">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-[11px] sm:text-xs text-emerald-100/80 leading-relaxed">
          WZLIST.TH สนับสนุนเฉพาะเซิร์ฟเวอร์ที่ปลอดภัย ไร้ไวรัสและโทรจัน
          หากพบไฟล์ต้องสงสัยในเซิร์ฟเวอร์นี้ สามารถแจ้งทีมงานผ่านเพจได้ทันที
        </p>
      </div>
    </>
  );
}

export default function ServerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen text-zinc-100 relative">
      <main className="relative z-10 max-w-4xl w-full mx-auto px-4 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          กลับหน้าแรก
        </Link>

        <Suspense
          fallback={
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center text-zinc-400 text-sm">
              กำลังโหลดข้อมูลเซิร์ฟ...
            </div>
          }
        >
          <ServerContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
