'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Flame,
  Globe,
  MessageCircle,
  Pin,
  Search,
  Server as ServerIcon,
  Shield,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Wrench,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  GENRES,
  MAIN_GENRES,
  MAIN_GENRES_NORM,
  MESSENGER_URL,
  PAGE_URL,
  isForeignServer,
  isNewServer,
  normGenre,
  type Server,
} from '@/lib/site';
import PromoteModal from '@/components/PromoteModal';
import {
  PinnedServerCard,
  RowCard,
  ScrollRow,
  ServerListRow,
} from '@/components/ServerCards';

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

  // นับผู้เข้าชม 1 ครั้งต่อ session (sessionStorage) + rate limit ฝั่ง API กันสปินรีเฟรช
  const trackVisit = useCallback(async () => {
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
  }, []);

  const fetchServers = useCallback(async () => {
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
        const rows = Array.isArray(data) ? (data as Server[]) : [];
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
      if (
        en &&
        (cnt > 0 || hasGenres || hasMsg || String(settings.upcoming_image ?? '').trim() !== '')
      ) {
        setTeaserOpen(true);
        setTeaserMinimized(false);
      }
    } catch (err) {
      setServers([]);
      setFetchError(
        err instanceof Error
          ? `เกิดข้อผิดพลาด: ${err.message}`
          : 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // หน่วง 0ms หลีกเลี่ยง cascading setState ระหว่าง mount effect
    const timer = setTimeout(() => {
      void fetchServers();
      void trackVisit();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchServers, trackVisit]);

  const filteredServers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return servers.filter((srv) => {
      const g = normGenre(srv.genre);
      let matchGenre = true;
      if (selectedGenre === 'อื่นๆ') {
        // แสดงทุก genre ที่ไม่ใช่หมวดหลัก (รวม "อื่นๆ", "ลุกหมอบไว", "เซิร์ฟแท้", ค่าว่าง ฯลฯ)
        matchGenre = !MAIN_GENRES_NORM.includes(g);
      } else if (selectedGenre !== 'ทั้งหมด') {
        matchGenre = g === normGenre(selectedGenre);
      }
      const matchName = (srv.name ?? '').toLowerCase().includes(q);
      const matchNew = !showNewOnly || isNewServer(srv.created_at);
      const matchForeign = !foreignOnly || isForeignServer(srv.country);
      return matchGenre && matchName && matchNew && matchForeign;
    });
  }, [servers, selectedGenre, searchQuery, showNewOnly, foreignOnly]);

  const pinnedServers = useMemo(
    () => filteredServers.filter((s) => Boolean(s.is_pinned)),
    [filteredServers]
  );

  const regularServers = useMemo(
    () => filteredServers.filter((s) => !s.is_pinned),
    [filteredServers]
  );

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
  const totalVotes = useMemo(
    () => servers.reduce((sum, s) => sum + (Number(s.votes) || 0), 0),
    [servers]
  );

  // ตั้งค่า teaser "เซิร์ฟใหม่กำลังจะลง" จาก site_settings
  const upcomingEnabled = ['1', 'true'].includes(
    (siteSettings.upcoming_enabled ?? '').toLowerCase()
  );
  const upcomingCount = Math.max(
    0,
    Math.min(99, parseInt(siteSettings.upcoming_count ?? '', 10) || 0)
  );
  const upcomingGenres = (siteSettings.upcoming_genres ?? '')
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  const upcomingMessage = (siteSettings.upcoming_message ?? '').trim();
  const upcomingImage = (siteSettings.upcoming_image ?? '').trim();
  // teaserEnabled = แอดมินเปิดไว้และมีเนื้อหาให้แสดง
  const teaserEnabled =
    upcomingEnabled &&
    (upcomingCount > 0 ||
      upcomingGenres.length > 0 ||
      upcomingMessage !== '' ||
      upcomingImage !== '');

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
              <p className="text-xs text-zinc-400">
                รวมเซิร์ฟ WarZ ไทย แจกโค้ด หาง่ายจบในที่เดียว
              </p>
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
              onClick={() => setShowPromoteModal(true)}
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
            ยอดโหวตรวมทั้งเว็บ{' '}
            <span className="text-white font-bold">{totalVotes.toLocaleString()}</span> โหวต
          </span>
          <span className="flex items-center gap-1.5">
            <ServerIcon className="w-3.5 h-3.5 text-zinc-400" />
            เซิร์ฟเวอร์ทั้งหมด <span className="text-white font-bold">{servers.length}</span>{' '}
            เซิร์ฟ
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
            <strong className="text-emerald-300">
              เคยสงสัยไหมว่าทำไมบางเซิร์ฟถึงไม่มีชื่ออยู่ที่นี่?
            </strong>{' '}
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
                    <PinnedServerCard
                      key={srv.id}
                      srv={srv}
                      giftCount={giftCounts[srv.id] ?? 0}
                    />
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
                    <ServerListRow
                      key={srv.id}
                      srv={srv}
                      index={index}
                      giftCount={giftCounts[srv.id] ?? 0}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-800/80 bg-zinc-900/80 backdrop-blur mt-12">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-400">
          <div>
            WZLIST.TH — ลงเซิร์ฟฟรี หรือทักเพจเพื่อซื้อแพ็กเกจปักหมุดไว้บนสุด
          </div>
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
            <span className="text-zinc-300 font-semibold">จุดยืนของ WZLIST.TH:</span>{' '}
            โหลดเกมมาเล่นไม่ใช่โหลดของแถมมาลงเครื่อง — เรายืนหยัดคัดกรองและสนับสนุนเฉพาะเซิร์ฟเวอร์
            WarZ ที่ปลอดภัย ปลอดไวรัสและโทรจันแก่คอมพิวเตอร์ผู้เล่นเท่านั้น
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

      {showPromoteModal && <PromoteModal onClose={() => setShowPromoteModal(false)} />}
    </div>
  );
}
