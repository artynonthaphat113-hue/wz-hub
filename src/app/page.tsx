'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  Shield,
  Pin,
  Users,
  ThumbsUp,
  Search,
  Sparkles,
  MessageCircle,
  X,
  Server as ServerIcon,
  ShieldCheck,
  Eye,
  Gift,
  Globe,
  Wrench,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import SafeImage from '@/components/SafeImage';

const PAGE_URL = 'https://www.facebook.com/profile.php?id=61597730903886';
const MESSENGER_URL = 'https://m.me/61597730903886';

interface Server {
  id: string;
  name: string;
  genre: string;
  is_official: boolean;
  is_pinned: boolean;
  pin_order: number;
  is_online: boolean;
  online_players?: string | number | null;
  show_players?: boolean;
  votes: number;
  description: string;
  is_verified?: boolean;
  request_ref?: string | null;
  created_at?: string | null;
  country?: string | null;
  file_status?: string | null;
  banner_url?: string | null;
  download_url?: string | null;
  website_url?: string | null;
  facebook_page_url?: string | null;
  facebook_group_url?: string | null;
}

const GENRES = ['ทั้งหมด', 'MK', 'เกราะเหล็ก', 'อาฟเตอร์ไลฟ์', 'แฟนตาซี', 'อื่นๆ'];
// หมวดหลัก — แท็บ "อื่นๆ" จะแสดงทุกเซิร์ฟ์ที่ genre ไม่ตรงกับหมวดเหล่านี้
const MAIN_GENRES = GENRES.filter((g) => g !== 'ทั้งหมด' && g !== 'อื่นๆ');

function normGenre(g?: string | null) {
  return (g ?? '').trim().toLowerCase();
}
const MAIN_GENRES_NORM = MAIN_GENRES.map(normGenre);

// เซิร์ฟเวอร์ "ใหม่" = สร้างภายใน 7 วันล่าสุด
const NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
function isNewServer(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  return Number.isFinite(t) && Date.now() - t < NEW_WINDOW_MS && Date.now() - t >= 0;
}

// เซิร์ฟต่างประเทศ = มี country และไม่ใช่ค่าไทย
const THAI_COUNTRY_VALUES = new Set(['', 'ไทย', 'th', 'thailand', 'country']);
function isForeignServer(country?: string | null): boolean {
  const c = (country ?? '').trim().toLowerCase();
  return c !== '' && !THAI_COUNTRY_VALUES.has(c);
}
function foreignLabel(country?: string | null): string {
  return (country ?? '').trim() || 'ต่างประเทศ';
}

// แสดงจำนวนผู้เล่นเฉพาะเมื่อเปิด show_players และค่าไม่ว่าง/ไม่ใช่ "0"
function hasVisiblePlayers(srv: { show_players?: boolean; online_players?: string | number | null }) {
  if (srv.show_players === false) return false;
  const v = String(srv.online_players ?? '').trim();
  return v !== '' && v !== '0';
}

export default function HomePage() {
  const [servers, setServers] = useState<Server[]>([]);
  const [selectedGenre, setSelectedGenre] = useState('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [pageViews, setPageViews] = useState<number | null>(null);
  const [giftCounts, setGiftCounts] = useState<Record<string, number>>({});
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [showNewOnly, setShowNewOnly] = useState(false);
  const [foreignOnly, setForeignOnly] = useState(false);
  const [teaserOpen, setTeaserOpen] = useState(false);
  const [teaserMinimized, setTeaserMinimized] = useState(false);
  const [teaserImgError, setTeaserImgError] = useState(false);
  const [maintenance, setMaintenance] = useState<{ on: boolean; message: string }>({
    on: false,
    message: '',
  });
  const [viewMode, setViewMode] = useState<'list' | 'rows'>('list');

  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [name, setName] = useState('');
  const [genre, setGenre] = useState('MK');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [groupUrl, setGroupUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [country, setCountry] = useState('');
  const [submitResult, setSubmitResult] = useState<{ name: string; genre: string; requestRef: string } | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    void fetchServers();
    void trackVisit();
  }, []);

  // นับผู้เข้าชม 1 ครั้งต่อ session (sessionStorage) + rate limit ฝั่ง API กันสปิ้นรีเฟรช
  async function trackVisit() {
    try {
      const counted = sessionStorage.getItem('wzlist_view_counted') === '1';
      if (counted) {
        const res = await fetch('/api/views');
        const data = await res.json().catch(() => ({}));
        if (typeof data?.views === 'number') setPageViews(data.views);
        return;
      }

      const res = await fetch('/api/views', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data?.views === 'number') {
        setPageViews(data.views);
        sessionStorage.setItem('wzlist_view_counted', '1');
      } else if (res.status === 429) {
        // โดน rate limit (เช่น refresh ถี่) — ดึงยอดอย่างเดียวไม่บวกซ้ำ
        const getRes = await fetch('/api/views');
        const getData = await getRes.json().catch(() => ({}));
        if (typeof getData?.views === 'number') setPageViews(getData.views);
      }
    } catch {
      // ไม่กระทบการใช้งานถ้านับยอดไม่สำเร็จ
    }
  }

  async function fetchServers() {
    setLoading(true);
    setFetchError('');
    try {
      const { data, error } = await supabase
        .from('servers')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('pin_order', { ascending: true })
        .order('votes', { ascending: false });

      if (error) {
        setServers([]);
        setFetchError(`ดึงข้อมูลเซิร์ฟไม่สำเร็จ: ${error.message}`);
      } else {
        // ซ่อนเซิร์ฟเวอร์ที่รอแอดมินยืนยันตัวตน (is_verified === false)
        const rows = Array.isArray(data) ? data : [];
        setServers(rows.filter((s) => s.is_verified !== false));
      }

      // นับจำนวน gift code ต่อเซิร์ฟเวอร์เพื่อแสดงป้าย "มีโค้ดแจก"
      const { data: giftRows } = await supabase.from('gift_codes').select('server_id');
      const counts: Record<string, number> = {};
      for (const row of giftRows ?? []) {
        const sid = (row as { server_id?: string }).server_id;
        if (sid) counts[sid] = (counts[sid] ?? 0) + 1;
      }
      setGiftCounts(counts);

      // ดึง settings สำหรับ teaser "เซิร์ฟใหม่กำลังจะลง" (ตารางอาจยังไม่มี — ข้ามเงียบๆ)
      const { data: settingRows } = await supabase
        .from('site_settings')
        .select('key, value');
      const settings: Record<string, string> = {};
      for (const row of settingRows ?? []) {
        const r = row as { key?: string; value?: string };
        if (r.key) settings[r.key] = r.value ?? '';
      }
      setSiteSettings(settings);

      // Maintenance mode — ถ้าแอดมินเปิดอยู่ ให้แสดงหน้าแจ้งปิดปรับปรุงแทนทั้งเว็บ
      // ยกเว้นแอดมินที่ล็อกอินอยู่และเปิดตัวเลือก "แอดมินดูหน้าเว็บได้" ใน /admin
      const maintOn = ['1', 'true'].includes(
        String(settings.maintenance_enabled ?? '').toLowerCase()
      );
      const maintMessage = String(settings.maintenance_message ?? '').trim();
      let blocked = maintOn;
      if (maintOn) {
        const previewOn = ['1', 'true'].includes(
          String(settings.maintenance_admin_preview ?? '').toLowerCase()
        );
        if (previewOn) {
          try {
            const sess = await fetch('/api/admin/session');
            const sessData = await sess.json().catch(() => ({}));
            if (sess.ok && sessData?.ok) blocked = false;
          } catch {
            // เช็คสิทธิ์ไม่สำเร็จ → ถือว่าไม่ใช่แอดมิน
          }
        }
      }
      setMaintenance({ on: blocked, message: maintMessage });
      if (blocked) {
        setLoading(false);
        return;
      }

      // เด้งหน้าต่างแจ้งเตือนทุกครั้งที่โหลดหน้า (ไม่เก็บสถานะปิดข้าม session)
      const en = ['1', 'true'].includes(String(settings.upcoming_enabled ?? '').toLowerCase());
      const cnt = parseInt(settings.upcoming_count ?? '', 10) || 0;
      const hasGenres = String(settings.upcoming_genres ?? '')
        .split(',')
        .some((g) => g.trim());
      const hasMsg = String(settings.upcoming_message ?? '').trim() !== '';
      if (en && (cnt > 0 || hasGenres || hasMsg || String(settings.upcoming_image ?? '').trim() !== '')) {
        setTeaserOpen(true);
        setTeaserMinimized(false);
      }
    } catch (err) {
      setServers([]);
      setFetchError(
        err instanceof Error ? `เกิดข้อผิดพลาด: ${err.message}` : 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAddServer(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    setFormMsg('');
    try {
      const res = await fetch('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          genre,
          description: description.trim(),
          banner_url: bannerUrl.trim() || undefined,
          facebook_page_url: pageUrl.trim() || undefined,
          facebook_group_url: groupUrl.trim() || undefined,
          download_url: downloadUrl.trim() || undefined,
          country: country.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setFormMsg(data?.error || 'ลงเซิร์ฟไม่สำเร็จ ลองใหม่อีกครั้ง');
      } else {
        setName('');
        setDescription('');
        setBannerUrl('');
        setPageUrl('');
        setGroupUrl('');
        setDownloadUrl('');
        setCountry('');
        setCopiedMsg(false);
        setSubmitResult({
          name: name.trim(),
          genre,
          requestRef: typeof data?.requestRef === 'string' ? data.requestRef : '',
        });
      }
    } catch {
      setFormMsg('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredServers = servers.filter((srv) => {
    const g = normGenre(srv.genre);
    let matchGenre = true;
    if (selectedGenre === 'อื่นๆ') {
      // แสดงทุก genre ที่ไม่ใช่หมวดหลัก (รวม "อื่นๆ", "ลุกหมอบไว", "เซิร์ฟแท้", ค่าว่าง ฯลฯ)
      matchGenre = !MAIN_GENRES_NORM.includes(g);
    } else if (selectedGenre !== 'ทั้งหมด') {
      matchGenre = g === normGenre(selectedGenre);
    }
    const matchName = (srv.name ?? '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchNew = !showNewOnly || isNewServer(srv.created_at);
    const matchForeign = !foreignOnly || isForeignServer(srv.country);
    return matchGenre && matchName && matchNew && matchForeign;
  });

  const pinnedServers = filteredServers.filter((s) => Boolean(s.is_pinned));
  const regularServers = filteredServers.filter((s) => !s.is_pinned);

  // มุมมองแนวนอนแยกหมวด — จัดกลุ่มจากข้อมูลจริงที่มีอยู่
  const rowGroups = useMemo(() => {
    const rows: { title: string; items: Server[] }[] = [];
    const fresh = filteredServers.filter((s) => isNewServer(s.created_at));
    const foreign = filteredServers.filter((s) => isForeignServer(s.country));

    if (pinnedServers.length > 0) rows.push({ title: 'เซิร์ฟเวอร์ปักหมุด', items: pinnedServers });
    if (fresh.length > 0) rows.push({ title: 'เซิร์ฟใหม่ล่าสุด', items: fresh });
    for (const g of MAIN_GENRES) {
      const items = filteredServers.filter((s) => normGenre(s.genre) === normGenre(g));
      if (items.length > 0) rows.push({ title: g, items });
    }
    const others = filteredServers.filter(
      (s) => !MAIN_GENRES_NORM.includes(normGenre(s.genre))
    );
    if (others.length > 0) rows.push({ title: 'อื่นๆ', items: others });
    if (foreign.length > 0) rows.push({ title: 'เซิร์ฟเวอร์ต่างประเทศ', items: foreign });
    return rows;
  }, [filteredServers, pinnedServers]);
  // ยอดโหวตรวมทั้งเว็บ คำนวณจาก votes จริงทุกเซิร์ฟเวอร์ในฐานข้อมูล
  const totalVotes = servers.reduce((sum, s) => sum + (Number(s.votes) || 0), 0);

  // ตั้งค่า teaser "เซิร์ฟใหม่กำลังจะลง" จาก site_settings
  const upcomingEnabled = ['1', 'true'].includes((siteSettings.upcoming_enabled ?? '').toLowerCase());
  const upcomingCount = Math.max(0, Math.min(99, parseInt(siteSettings.upcoming_count ?? '', 10) || 0));
  const upcomingGenres = (siteSettings.upcoming_genres ?? '')
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  const upcomingMessage = (siteSettings.upcoming_message ?? '').trim();
  const upcomingImage = (siteSettings.upcoming_image ?? '').trim();
  // teaserEnabled = แอดมินเปิดไว้และมีเนื้อหาให้แสดง
  const teaserEnabled =
    upcomingEnabled &&
    (upcomingCount > 0 || upcomingGenres.length > 0 || upcomingMessage !== '' || upcomingImage !== '');

  // Maintenance mode — ผู้ใช้งานทั่วไปเห็นหน้าแจ้งปิดปรับปรุง (หน้า /admin แยก route ใช้ได้ปกติ)
  if (maintenance.on) {
    return (
      <div className="min-h-screen text-zinc-100 flex items-center justify-center relative z-10 px-4">
        <div className="bg-zinc-900/95 border border-zinc-800 rounded-2xl max-w-md w-full p-8 text-center space-y-4">
          <div className="bg-red-600 p-3 rounded-2xl w-fit mx-auto">
            <Wrench className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">ระบบกำลังอัปเดต</h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            {maintenance.message ||
              'ขออภัยในความไม่สะดวก ขณะนี้ WZLIST.TH กำลังอยู่ระหว่างการอัปเดตระบบ กรุณากลับมาใหม่ในอีกสักครู่ครับ'}
          </p>
          <a
            href={PAGE_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300 font-semibold"
          >
            <MessageCircle className="w-4 h-4" /> ติดตามข่าวสารที่เพจ WZLIST.TH
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-zinc-100 flex flex-col relative z-10">
      <header className="border-b border-zinc-800/80 bg-zinc-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="bg-red-600 p-2 rounded-lg">
              <Flame className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-wider text-white">
                WZ<span className="text-red-500">LIST</span>.TH
              </h1>
              <p className="text-xs text-zinc-400">รวมเซิร์ฟ WarZ ไทย แจกโค้ด หาง่ายจบในที่เดียว</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                name="search"
                placeholder="ค้นหาชื่อเซิร์ฟ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
              />
            </div>

            <a
              href={PAGE_URL}
              target="_blank"
              rel="noreferrer"
              className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-sm font-semibold px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-sky-400" /> ติดต่อเพจ
            </a>

            <button
              type="button"
              onClick={() => {
                setFormMsg('');
                setSubmitResult(null);
                setShowPromoteModal(true);
              }}
              className="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer"
            >
              + ลงเซิร์ฟ
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 py-8 flex-1">
        <div className="flex flex-wrap items-center gap-2 mb-8">
          {GENRES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSelectedGenre(item)}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                selectedGenre === item
                  ? 'bg-red-600 text-white shadow-lg shadow-red-600/25'
                  : 'bg-zinc-900/90 text-zinc-400 hover:bg-zinc-800 hover:text-white border border-zinc-800'
              }`}
            >
              {item}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowNewOnly((v) => !v)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              showNewOnly
                ? 'bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/25'
                : 'bg-zinc-900/90 text-emerald-400 hover:bg-zinc-800 border border-emerald-500/40'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> ใหม่
          </button>
          <button
            type="button"
            onClick={() => setForeignOnly((v) => !v)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              foreignOnly
                ? 'bg-sky-500 text-zinc-950 shadow-lg shadow-sky-500/25'
                : 'bg-zinc-900/90 text-sky-400 hover:bg-zinc-800 border border-sky-500/40'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> ต่างประเทศ
          </button>
          <select
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value === 'rows' ? 'rows' : 'list')}
            className="ml-auto bg-zinc-900/90 border border-zinc-800 text-zinc-300 text-xs font-semibold px-3 py-2 rounded-full focus:outline-none focus:border-red-500 cursor-pointer"
            title="เลือกมุมมอง"
          >
            <option value="list">มุมมองปกติ</option>
            <option value="rows">เรียงแนวนอนแยกหมวด</option>
          </select>
        </div>

        {/* สถิติรวมทั้งเว็บ */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 mb-6 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <ThumbsUp className="w-3.5 h-3.5 text-red-400" />
            ยอดโหวตรวมทั้งเว็บ <span className="text-white font-bold">{totalVotes.toLocaleString()}</span> โหวต
          </span>
          <span className="flex items-center gap-1.5">
            <ServerIcon className="w-3.5 h-3.5 text-zinc-400" />
            เซิร์ฟเวอร์ทั้งหมด <span className="text-white font-bold">{servers.length}</span> เซิร์ฟ
          </span>
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-sky-400" />
            ผู้เข้าชมเว็บไซต์{' '}
            <span className="text-white font-bold">
              {pageViews === null ? '—' : `${pageViews.toLocaleString()} ครั้ง`}
            </span>
          </span>
        </div>

        {/* แถบจุดยืนด้านความปลอดภัย */}
        <div className="mb-8 flex items-start gap-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl px-4 py-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            <strong className="text-emerald-300">เคยสงสัยไหมว่าทำไมบางเซิร์ฟถึงไม่มีชื่ออยู่ที่นี่?</strong>{' '}
            — WZLIST.TH สนับสนุนเฉพาะเซิร์ฟเวอร์ที่ปลอดภัย ไร้ไวรัสและโทรจัน
            เพื่อปกป้องคอมพิวเตอร์ของคุณเท่านั้น
          </p>
        </div>

        {fetchError && (
          <div className="mb-6 bg-red-950/60 border border-red-500/50 text-red-200 rounded-xl p-4 text-sm flex items-center justify-between gap-4">
            <span>{fetchError}</span>
            <button
              type="button"
              onClick={() => void fetchServers()}
              className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {loading ? (
          <div className="text-center py-20 text-zinc-400">กำลังดึงรายชื่อเซิร์ฟ...</div>
        ) : viewMode === 'rows' ? (
          rowGroups.length === 0 ? (
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-8 text-center text-zinc-400 text-sm">
              ยังไม่มีเซิร์ฟเวอร์ที่ตรงกับตัวกรอง
            </div>
          ) : (
            <div className="space-y-8">
              {rowGroups.map((row) => (
                <ScrollRow key={row.title} title={row.title}>
                  {row.items.map((srv) => (
                    <RowCard key={srv.id} srv={srv} giftCount={giftCounts[srv.id] ?? 0} />
                  ))}
                </ScrollRow>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-10">
            {pinnedServers.length > 0 && (
              <section>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <Pin className="w-5 h-5 text-red-500" />
                    <h2 className="text-lg font-bold text-red-500">เซิร์ฟเวอร์ปักหมุด</h2>
                  </div>
                  <a
                    href={MESSENGER_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-red-400 hover:text-red-300 underline underline-offset-4"
                  >
                    สนใจปักหมุดเซิร์ฟไว้บนสุด? ทักเพจ →
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pinnedServers.map((srv) => (
                    <Link
                      key={srv.id}
                      href={`/server/${srv.id}`}
                      className="group block bg-zinc-900/95 border border-red-500/40 hover:border-red-400 rounded-xl overflow-hidden transition shadow-lg"
                    >
                      <div className="relative h-40 w-full bg-zinc-800 overflow-hidden">
                        <SafeImage
                          src={srv.banner_url || '/warzth_banner.jpg'}
                          alt={srv.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />

                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className="bg-red-500 text-white text-[11px] font-extrabold px-2.5 py-0.5 rounded flex items-center gap-1">
                            <Pin className="w-3 h-3" /> ปักหมุด
                          </span>
                          {srv.is_official && (
                            <span className="bg-blue-600 text-white text-[11px] font-bold px-2 py-0.5 rounded">
                              Official
                            </span>
                          )}
                          {isNewServer(srv.created_at) && (
                            <span className="bg-emerald-500 text-zinc-950 text-[11px] font-extrabold px-2 py-0.5 rounded">
                              NEW
                            </span>
                          )}
                          {isForeignServer(srv.country) && (
                            <span className="bg-sky-500 text-zinc-950 text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
                              <Globe className="w-3 h-3" /> {foreignLabel(srv.country)}
                            </span>
                          )}
                          {srv.file_status === 'checked' ? (
                            <span className="bg-emerald-600/90 text-white text-[11px] font-bold px-2 py-0.5 rounded">
                              ตรวจไฟล์แล้ว
                            </span>
                          ) : (
                            <span className="bg-amber-500/90 text-zinc-950 text-[11px] font-bold px-2 py-0.5 rounded">
                              รอตรวจสอบ
                            </span>
                          )}
                          <span className="bg-zinc-950/85 text-zinc-200 text-xs px-2 py-0.5 rounded">
                            {srv.genre || 'อื่นๆ'}
                          </span>
                          {(giftCounts[srv.id] ?? 0) > 0 && (
                            <span className="bg-emerald-600 text-white text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
                              <Gift className="w-3 h-3" /> มีโค้ดแจก ({giftCounts[srv.id]})
                            </span>
                          )}
                        </div>

                        <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-zinc-950/85 px-2.5 py-1 rounded-full text-xs">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              srv.is_online ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'
                            }`}
                          />
                          <span className={srv.is_online ? 'text-emerald-400' : 'text-red-400'}>
                            {srv.is_online ? 'Online' : 'Offline'}
                          </span>
                        </div>
                      </div>

                      <div className="p-4">
                        <h3 className="text-lg font-bold text-white">{srv.name}</h3>
                        <p className="text-zinc-400 text-sm mt-1 line-clamp-2">{srv.description}</p>
                        <div className="flex items-center justify-between mt-4 pt-3 border-t border-zinc-800 text-xs text-zinc-400">
                          <div className="flex items-center gap-4">
                            {hasVisiblePlayers(srv) && (
                              <span className="flex items-center gap-1 text-zinc-300">
                                <Users className="w-3.5 h-3.5 text-emerald-400" />
                                {String(srv.online_players)} คนเล่น
                              </span>
                            )}
                            <span className="flex items-center gap-1 text-zinc-300">
                              <ThumbsUp className="w-3.5 h-3.5 text-red-400" />
                              {(srv.votes ?? 0).toLocaleString()} โหวต
                            </span>
                          </div>
                          <span className="text-red-400 font-semibold flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" /> รับโค้ด / เข้าดู →
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section>
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-5 h-5 text-red-500" />
                <h2 className="text-lg font-bold text-white">
                  รายชื่อเซิร์ฟเวอร์ทั้งหมด ({regularServers.length})
                </h2>
              </div>

              {regularServers.length === 0 ? (
                <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-8 text-center text-zinc-400 text-sm">
                  {showNewOnly
                    ? 'ยังไม่มีเซิร์ฟเวอร์อัปเดตใหม่ในตอนนี้ — ติดตามได้ที่เพจ WZLIST.TH'
                    : 'ยังไม่มีเซิร์ฟเวอร์แสดงในหมวดนี้'}
                </div>
              ) : (
                <div className="space-y-3">
                  {regularServers.map((srv, index) => (
                    <Link
                      key={srv.id}
                      href={`/server/${srv.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-900/95 hover:bg-zinc-800/80 border border-zinc-800 rounded-xl p-4 transition"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center font-bold text-zinc-400 text-sm shrink-0">
                          #{index + 1}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-white">{srv.name}</h3>
                            <span className="bg-zinc-800 text-zinc-300 text-xs px-2 py-0.5 rounded">
                              {srv.genre || 'อื่นๆ'}
                            </span>
                            {isNewServer(srv.created_at) && (
                              <span className="bg-emerald-500 text-zinc-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                                NEW
                              </span>
                            )}
                            {isForeignServer(srv.country) && (
                              <span className="bg-sky-500/90 text-zinc-950 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                <Globe className="w-2.5 h-2.5" /> {foreignLabel(srv.country)}
                              </span>
                            )}
                            {srv.file_status === 'checked' ? (
                              <span className="bg-emerald-600/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                                ตรวจไฟล์แล้ว
                              </span>
                            ) : (
                              <span className="bg-amber-500/80 text-zinc-950 text-[10px] font-bold px-1.5 py-0.5 rounded">
                                รอตรวจสอบ
                              </span>
                            )}
                            {(giftCounts[srv.id] ?? 0) > 0 && (
                              <span className="bg-emerald-600/90 text-white text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
                                <Gift className="w-3 h-3" /> มีโค้ดแจก ({giftCounts[srv.id]})
                              </span>
                            )}
                          </div>
                          <p className="text-zinc-400 text-xs mt-1 line-clamp-1">{srv.description}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 text-xs shrink-0">
                        {hasVisiblePlayers(srv) && (
                          <span className="flex items-center gap-1 text-zinc-300">
                            <Users className="w-3.5 h-3.5 text-emerald-400" />
                            {String(srv.online_players)}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-zinc-300">
                          <ThumbsUp className="w-3.5 h-3.5 text-red-400" />
                          {(srv.votes ?? 0).toLocaleString()}
                        </span>
                        <span className="bg-zinc-800 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg font-medium transition">
                          รับโค้ด / ดูเซิร์ฟ
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-800/80 bg-zinc-900/80 backdrop-blur mt-12">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <div>WZLIST.TH — ลงเซิร์ฟฟรี หรือทักเพจเพื่อซื้อแพ็กเกจปักหมุดไว้บนสุด</div>
          <a
            href={PAGE_URL}
            target="_blank"
            rel="noreferrer"
            className="text-sky-400 hover:text-sky-300 font-semibold flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" /> เพจหลัก WZLIST.TH
          </a>
        </div>
        <div className="border-t border-zinc-800/60">
          <div className="max-w-6xl mx-auto px-4 py-4 text-[11px] sm:text-xs text-zinc-500 leading-relaxed">
            <span className="text-zinc-300 font-semibold">จุดยืนของ WZLIST.TH:</span> โหลดเกมมาเล่น
            ไม่ใช่โหลดของแถมมาลงเครื่อง — เรายืนหยัดคัดกรองและสนับสนุนเฉพาะเซิร์ฟเวอร์ WarZ
            ที่ปลอดภัย ปลอดไวรัสและโทรจันแก่คอมพิวเตอร์ผู้เล่นเท่านั้น
            หากพบเซิร์ฟเวอร์ที่มีไฟล์ต้องสงสัย สามารถแจ้งทีมงานผ่านเพจได้ทันที
          </div>
        </div>
      </footer>

      {/* Teaser modal: เด้งทุกครั้งที่เข้า/รีเฟรชหน้า (ไม่เก็บสถานะปิด) */}
      {teaserEnabled && teaserOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => {
            setTeaserOpen(false);
            setTeaserMinimized(true);
          }}
        >
          <div
            className="bg-gradient-to-br from-zinc-900 to-amber-950/40 border border-amber-500/50 rounded-2xl w-full max-w-sm p-6 relative shadow-2xl shadow-amber-500/10"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setTeaserOpen(false);
                setTeaserMinimized(true);
              }}
              className="text-zinc-500 hover:text-white absolute top-4 right-4 cursor-pointer"
              title="ปิด"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-3">
              <div className="bg-amber-500 p-2 rounded-lg">
                <Sparkles className="w-5 h-5 text-zinc-950" />
              </div>
              <h3 className="text-lg font-extrabold text-amber-300">
                เซิร์ฟใหม่กำลังจะลง!
              </h3>
            </div>

            <p className="text-sm text-zinc-200 leading-relaxed">
              {upcomingMessage ||
                'เตรียมตัวพบกับเซิร์ฟเวอร์ WarZ ใหม่ล่าสุดจาก WZLIST.TH เร็วๆ นี้'}
            </p>

            {upcomingImage && !teaserImgError && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={upcomingImage}
                alt="เซิร์ฟใหม่กำลังจะลง"
                onError={() => setTeaserImgError(true)}
                className="mt-3 w-full h-40 object-cover rounded-xl border border-amber-500/30 bg-zinc-800"
              />
            )}

            {upcomingCount > 0 && (
              <div className="mt-3 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3.5 py-2.5 text-sm">
                <span className="text-amber-200 font-bold">{upcomingCount}</span>
                <span className="text-zinc-300"> เซิร์ฟเวอร์กำลังจะเปิดให้เล่น</span>
              </div>
            )}

            {upcomingGenres.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {upcomingGenres.map((g) => (
                  <span
                    key={g}
                    className="bg-amber-500/15 border border-amber-500/40 text-amber-200 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            <p className="text-[11px] text-zinc-500 mt-4">
              ติดตามข่าวสารและรอการอัปเดตได้ที่เพจ WZLIST.TH
            </p>

            <button
              type="button"
              onClick={() => {
                setTeaserOpen(false);
                setTeaserMinimized(true);
              }}
              className="mt-4 w-full bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-bold py-2.5 rounded-xl transition cursor-pointer"
            >
              รับทราบ
            </button>
          </div>
        </div>
      )}

      {/* กล่องย่อมุมซ้าย — คลิกเพื่อเปิดหน้าต่างแจ้งเตือนอีกครั้ง */}
      {teaserEnabled && !teaserOpen && teaserMinimized && (
        <button
          type="button"
          onClick={() => {
            setTeaserOpen(true);
            setTeaserMinimized(false);
          }}
          className="fixed bottom-4 left-4 z-40 flex items-center gap-2 bg-zinc-900/95 border border-amber-500/50 hover:border-amber-400 rounded-xl px-3.5 py-2.5 shadow-lg shadow-amber-500/10 transition cursor-pointer max-w-[240px]"
        >
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs text-amber-200 font-semibold text-left leading-tight">
            เซิร์ฟใหม่กำลังจะลง!
            {upcomingCount > 0 ? ` (${upcomingCount} เซิร์ฟ)` : ''}
          </span>
        </button>
      )}

      {showPromoteModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6 relative">
            <button
              type="button"
              onClick={() => setShowPromoteModal(false)}
              className="text-zinc-400 hover:text-white absolute top-4 right-4 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {submitResult ? (
              <div className="space-y-4">
                <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4">
                  <h3 className="text-base font-bold text-emerald-300 mb-1">ส่งคำขอลงเซิร์ฟเวอร์สำเร็จ!</h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    ระบบบันทึกคำขอของคุณไว้แล้ว ขั้นตอนถัดไปคือ<strong className="text-white">ยืนยันตัวตนกับเพจ</strong>{' '}
                    เพื่อให้แอดมินตรวจสอบและอนุมัติเผยแพร่บนหน้าเว็บ
                  </p>
                </div>

                <div className="bg-zinc-800/70 border border-zinc-700 rounded-xl p-3.5 text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-400">ชื่อเซิร์ฟเวอร์</span>
                    <span className="text-white font-semibold text-right">{submitResult.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-400">หมวดหมู่</span>
                    <span className="text-white">{submitResult.genre}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-400">รหัสอ้างอิงคำขอ</span>
                    <span className="text-red-400 font-mono font-bold">{submitResult.requestRef || '-'}</span>
                  </div>
                </div>

                <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-3.5 text-xs text-amber-200 leading-relaxed">
                  <strong>หมายเหตุ:</strong> หลังส่งแล้ว<strong>ไม่สามารถแก้ไขข้อมูลเองผ่านหน้าเว็บได้</strong>
                  หากต้องการแก้ไข ลิงก์ หรือขอปักหมุด/โปรโมท
                  กรุณา<strong>ทักหาเพจ WZLIST.TH เท่านั้น</strong> พร้อมแจ้งรหัสอ้างอิงคำขอ
                </div>

                {submitResult.requestRef && (
                  <button
                    type="button"
                    onClick={async () => {
                      const msg = `สวัสดีครับ ผม/ดิฉันต้องการยืนยันตัวตนสำหรับคำขอลงเซิร์ฟเวอร์\nชื่อเซิร์ฟ: ${submitResult.name}\nหมวดหมู่: ${submitResult.genre}\nรหัสอ้างอิง: ${submitResult.requestRef}`;
                      try {
                        await navigator.clipboard.writeText(msg);
                        setCopiedMsg(true);
                        setTimeout(() => setCopiedMsg(false), 2000);
                      } catch {
                        /* clipboard อาจถูกปฏิเสธ */
                      }
                    }}
                    className="w-full bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-semibold px-3 py-2 rounded-lg transition cursor-pointer"
                  >
                    {copiedMsg ? 'คัดลอกข้อความแล้ว ✓' : 'คัดลอกข้อความแจ้งยืนยันตัวตน'}
                  </button>
                )}

                <a
                  href={MESSENGER_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full text-center bg-sky-600 hover:bg-sky-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg transition"
                >
                  ทักแชทเพจเพื่อยืนยันตัวตน →
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setSubmitResult(null);
                    setShowPromoteModal(false);
                  }}
                  className="w-full text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            ) : (
            <>
            <h3 className="text-lg font-bold text-white mb-1">ลงเซิร์ฟเวอร์ฟรี</h3>
            <p className="text-xs text-zinc-400 mb-4">
              กรอกข้อมูลเซิร์ฟและลิงก์รูปหน้าปกได้เลย หลังส่งต้องยืนยันตัวตนกับเพจก่อนเผยแพร่
              และไม่สามารถแก้ไขเองผ่านหน้าเว็บได้
            </p>

            <form onSubmit={handleAddServer} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-zinc-300 mb-1">ชื่อเซิร์ฟเวอร์</label>
                <input
                  type="text"
                  name="server-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น WZ SIAM CLASSIC"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-zinc-300 mb-1">หมวดหมู่</label>
                <select
                  name="genre"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                >
                  {GENRES.filter((g) => g !== 'ทั้งหมด').map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-300 mb-1">ลิงก์รูปหน้าปกเซิร์ฟ (URL)</label>
                <input
                  type="url"
                  name="banner-url"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-300 mb-1">ลิงก์เพจเซิร์ฟ</label>
                  <input
                    type="url"
                    name="facebook-page-url"
                    value={pageUrl}
                    onChange={(e) => setPageUrl(e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 mb-1">ลิงก์กลุ่มเซิร์ฟ</label>
                  <input
                    type="url"
                    name="facebook-group-url"
                    value={groupUrl}
                    onChange={(e) => setGroupUrl(e.target.value)}
                    placeholder="https://facebook.com/groups/..."
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-300 mb-1">ลิงก์ดาวน์โหลด</label>
                  <input
                    type="url"
                    name="download-url"
                    value={downloadUrl}
                    onChange={(e) => setDownloadUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-300 mb-1">ประเทศ/โซนเซิร์ฟเวอร์ (เว้นว่าง = ไทย)</label>
                <input
                  type="text"
                  name="country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="เช่น เวียดนาม, ลาว, พม่า"
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-zinc-300 mb-1">รายละเอียดสั้นๆ</label>
                <textarea
                  name="description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="จุดเด่นเซิร์ฟ แนวเล่น ของแจก..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="bg-red-950/40 border border-red-500/40 rounded-xl p-3 text-xs text-red-200/90 leading-relaxed">
                <strong className="text-red-300">ข้อกำหนด:</strong> ไม่ใช่ทุกเซิร์ฟจะได้ขึ้นหน้าเว็บนี้:
                เราสนับสนุนเฉพาะเซิร์ฟเวอร์ที่ปลอดภัย ไม่มีไวรัสหรือโทรจันแอบแฝงในตัวเกม
                หากตรวจพบจะถูกลบออกจากระบบทันที
              </div>

              {formMsg && <p className="text-xs text-red-400">{formMsg}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPromoteModal(false)}
                  className="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'กำลังส่ง...' : 'ส่งคำขอลงเซิร์ฟ'}
                </button>
              </div>
            </form>
            </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Horizontal rows view components ----------

function ScrollRow({ title, children }: { title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) =>
    ref.current?.scrollBy({ left: dir * 620, behavior: 'smooth' });

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Pin className="w-4 h-4 text-red-500" /> {title}
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scroll(-1)}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
            title="เลื่อนซ้าย"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
            title="เลื่อนขวา"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="flex gap-3 overflow-x-auto pb-2"
        style={{ scrollbarWidth: 'thin' }}
      >
        {children}
      </div>
    </section>
  );
}

function RowCard({ srv, giftCount }: { srv: Server; giftCount: number }) {
  return (
    <Link
      href={`/server/${srv.id}`}
      className="group block w-60 shrink-0 bg-zinc-900/95 border border-zinc-800 hover:border-red-500/60 rounded-xl overflow-hidden transition"
    >
      <div className="relative h-32 w-full bg-zinc-800 overflow-hidden">
        <SafeImage
          src={srv.banner_url || '/warzth_banner.jpg'}
          alt={srv.name}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />
        <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
          {isNewServer(srv.created_at) && (
            <span className="bg-emerald-500 text-zinc-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
              NEW
            </span>
          )}
          {isForeignServer(srv.country) && (
            <span className="bg-sky-500 text-zinc-950 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
              <Globe className="w-2.5 h-2.5" /> {foreignLabel(srv.country)}
            </span>
          )}
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1 bg-zinc-950/85 px-2 py-0.5 rounded-full text-[10px]">
          <span className={`w-1.5 h-1.5 rounded-full ${srv.is_online ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
          <span className={srv.is_online ? 'text-emerald-400' : 'text-red-400'}>
            {srv.is_online ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>
      <div className="p-3">
        <h3 className="font-bold text-white text-sm truncate">{srv.name}</h3>
        <p className="text-zinc-500 text-[11px] truncate mt-0.5">{srv.genre || 'อื่นๆ'}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-zinc-400">
          {hasVisiblePlayers(srv) && (
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3 text-emerald-400" />
              {String(srv.online_players)}
            </span>
          )}
          <span className="flex items-center gap-1">
            <ThumbsUp className="w-3 h-3 text-red-400" />
            {(srv.votes ?? 0).toLocaleString()}
          </span>
          {giftCount > 0 && (
            <span className="flex items-center gap-1 text-emerald-400 font-semibold">
              <Gift className="w-3 h-3" /> {giftCount} โค้ด
            </span>
          )}
          <span
            className={`flex items-center gap-1 font-semibold ${
              srv.file_status === 'checked' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            {srv.file_status === 'checked' ? 'ตรวจแล้ว' : 'รอตรวจ'}
          </span>
        </div>
      </div>
    </Link>
  );
}
