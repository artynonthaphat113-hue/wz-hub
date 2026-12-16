'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Flag,
  Flame,
  Gift,
  Loader2,
  LogOut,
  Pin,
  Server as ServerIcon,
  Shield,
  ThumbsUp,
} from 'lucide-react';
import GiftCodesManager from './_components/gift-codes-manager';
import ReportsPanel from './_components/reports-panel';
import ServerManager from './_components/server-manager';
import SiteControls from './_components/site-controls';
import {
  inputCls,
  labelCls,
  type AdminApi,
  type ApiResponse,
  type GiftCode,
  type ServerReport,
  type ServerRow,
  type Stats,
  type UploadImage,
} from './_components/types';

type MobileTab = 'servers' | 'codes' | 'controls' | 'reports';

export default function AdminClient() {
  const [authed, setAuthed] = useState(false);
  const [secret, setSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [loginMsg, setLoginMsg] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [stats, setStats] = useState<Stats | null>(null);
  const [servers, setServers] = useState<ServerRow[]>([]);
  const [codes, setCodes] = useState<GiftCode[]>([]);
  const [reports, setReports] = useState<ServerReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [mobileTab, setMobileTab] = useState<MobileTab>('servers');

  // Key เก็บเฉพาะในหน่วยความจำของหน้านี้ — ไม่เขียนลง localStorage/cookie
  // ทุก API call ส่ง x-admin-key ไปให้เซิร์ฟเวอร์ตรวจ ADMIN_SECRET ทุกครั้ง
  const adminKeyRef = useRef('');

  const api = useCallback(
    async <T,>(path: string, options?: RequestInit): Promise<ApiResponse<T>> => {
      const res = await fetch(path, {
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKeyRef.current,
        },
        ...options,
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, status: res.status, data: data as T };
    },
    []
  ) as AdminApi;

  const uploadImage = useCallback<UploadImage>(async (file) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'x-admin-key': adminKeyRef.current },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.url === 'string') {
        return { ok: true, url: data.url };
      }
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'อัปโหลดรูปไม่สำเร็จ',
      };
    } catch {
      return { ok: false, error: 'อัปโหลดรูปไม่สำเร็จ' };
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [sRes, gRes, stRes, rRes] = await Promise.all([
      api<{ servers?: ServerRow[] }>('/api/admin/servers'),
      api<{ codes?: GiftCode[] }>('/api/admin/gift-codes'),
      api<Stats>('/api/admin/stats'),
      api<{ reports?: ServerReport[] }>('/api/admin/reports'),
    ]);
    if (sRes.ok) setServers(sRes.data.servers ?? []);
    if (gRes.ok) setCodes(gRes.data.codes ?? []);
    if (rRes.ok) setReports(rRes.data.reports ?? []);
    if (stRes.ok) setStats(stRes.data);
    setLoading(false);
  }, [api]);

  useEffect(() => {
    if (!authed) return;
    const t = setTimeout(() => void loadAll(), 0);
    return () => clearTimeout(t);
  }, [authed, loadAll]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginMsg('');
    const { ok, data } = await api<{ ok?: boolean; error?: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ secret }),
    });
    setLoggingIn(false);
    if (ok && data.ok) {
      adminKeyRef.current = secret;
      setAuthed(true);
      setSecret('');
    } else {
      setLoginMsg(data?.error || 'เข้าสู่ระบบไม่สำเร็จ');
    }
  }

  async function handleLogout() {
    await api('/api/admin/logout', { method: 'POST' });
    adminKeyRef.current = '';
    setAuthed(false);
    setServers([]);
    setCodes([]);
    setReports([]);
    setStats(null);
    setMsg('');
  }

  const handleReportDeleted = useCallback((id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleViewsChanged = useCallback((views: number) => {
    setStats((prev) => (prev ? { ...prev, pageViews: views } : prev));
  }, []);

  const statCards = useMemo(
    () => [
      {
        label: 'เซิร์ฟทั้งหมด',
        value: stats?.totalServers ?? '—',
        icon: ServerIcon,
        color: 'text-zinc-300',
      },
      { label: 'ปักหมุด', value: stats?.pinned ?? '—', icon: Pin, color: 'text-red-400' },
      {
        label: 'Official',
        value: stats?.official ?? '—',
        icon: Shield,
        color: 'text-blue-400',
      },
      {
        label: 'โหวตรวม',
        value: (stats?.totalVotes ?? 0).toLocaleString(),
        icon: ThumbsUp,
        color: 'text-amber-400',
      },
      {
        label: 'Gift Codes',
        value: stats?.totalCodes ?? '—',
        icon: Gift,
        color: 'text-emerald-400',
      },
      {
        label: 'ผู้เข้าชม',
        value: (stats?.pageViews ?? 0).toLocaleString(),
        icon: Eye,
        color: 'text-sky-400',
      },
    ],
    [stats]
  );

  const mobileTabs = useMemo(
    () =>
      [
        { id: 'servers' as const, label: 'เซิร์ฟเวอร์', icon: ServerIcon, count: servers.length },
        { id: 'codes' as const, label: 'Gift Codes', icon: Gift, count: codes.length },
        { id: 'controls' as const, label: 'ตั้งค่า/อัปเดต', icon: Shield, count: null },
        { id: 'reports' as const, label: 'รายงาน', icon: Flag, count: reports.length },
      ],
    [servers.length, codes.length, reports.length]
  );

  /* ---------- Login ---------- */
  if (!authed) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="bg-red-600 p-2 rounded-lg">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">WZLIST Admin</h1>
              <p className="text-xs text-zinc-500">เข้าสู่ระบบผู้ดูแลระบบ</p>
            </div>
          </div>

          <div>
            <label className={labelCls}>Key</label>
            <div className="relative">
              <input
                type={showSecret ? 'text' : 'password'}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Key"
                autoFocus
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowSecret((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {loginMsg && <p className="text-xs text-red-400">{loginMsg}</p>}

          <button
            type="submit"
            disabled={loggingIn || !secret}
            className="w-full bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
            เข้าสู่ระบบ
          </button>
        </form>
      </div>
    );
  }

  const stickyAside =
    'xl:sticky xl:top-[104px] xl:max-h-[calc(100vh-120px)] xl:overflow-y-auto min-w-0';

  /* ---------- Dashboard ---------- */
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header + quick navigation */}
      <header className="border-b border-zinc-800 bg-zinc-900/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-[1560px] mx-auto px-4 pt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="bg-red-600 p-2 rounded-lg">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white">WZLIST Admin</h1>
              <p className="text-[11px] text-zinc-500">Control Panel</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="text-xs text-zinc-400 hover:text-white border border-zinc-700 hover:border-red-500/60 rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> ออกจากระบบ
          </button>
        </div>

        {/* Mobile/tablet tabs */}
        <nav className="max-w-[1560px] mx-auto px-4 py-2 flex items-center gap-1.5 overflow-x-auto xl:hidden">
          {mobileTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMobileTab(tab.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`shrink-0 flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer ${
                mobileTab === tab.id
                  ? 'bg-red-600 text-white'
                  : 'bg-zinc-800/70 text-zinc-400 hover:text-white border border-zinc-700'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
              {tab.count !== null && tab.count > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    mobileTab === tab.id
                      ? 'bg-black/25 text-white'
                      : 'bg-zinc-700 text-zinc-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Desktop quick links */}
        <nav className="hidden xl:flex max-w-[1560px] mx-auto px-4 pb-2 items-center gap-2 text-[11px]">
          <span className="text-zinc-500 mr-1">ทางลัด:</span>
          {[
            { href: '#admin-controls', label: 'เปิด/ปิด & อัปเดต' },
            { href: '#admin-servers', label: 'เซิร์ฟเวอร์' },
            { href: '#admin-gift-codes', label: 'Gift Codes' },
            { href: '#admin-reports', label: `รายงานปัญหา (${reports.length})` },
          ].map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="px-2.5 py-1 rounded-lg bg-zinc-800/70 hover:bg-zinc-700 text-zinc-400 hover:text-white border border-zinc-700 transition"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </header>

      <main className="max-w-[1560px] mx-auto px-4 py-4 space-y-4">
        {msg && (
          <div className="bg-zinc-900 border border-zinc-800 text-sm text-zinc-300 rounded-xl px-4 py-2.5">
            {msg}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {statCards.map((c) => (
            <div
              key={c.label}
              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-3 flex items-center gap-2.5"
            >
              <c.icon className={`w-5 h-5 ${c.color} shrink-0`} />
              <div className="min-w-0">
                <div className="text-lg font-extrabold text-white leading-none">
                  {c.value}
                </div>
                <div className="text-[11px] text-zinc-500 mt-1">{c.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 3 zones: reports left · servers & gift codes center · controls vertical right */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,260px)_minmax(0,1fr)_minmax(0,320px)] xl:items-start">
          {/* Left zone — server reports */}
          <aside
            className={`${
              mobileTab === 'reports' ? 'block' : 'hidden'
            } xl:block xl:order-1 ${stickyAside}`}
          >
            <ReportsPanel api={api} reports={reports} onDeleted={handleReportDeleted} />
          </aside>

          {/* Center zone — servers + gift codes */}
          <div
            className={`${
              mobileTab === 'servers' || mobileTab === 'codes' ? 'block' : 'hidden'
            } xl:block xl:order-2 min-w-0 space-y-4`}
          >
            <div className={`${mobileTab === 'servers' ? 'block' : 'hidden'} xl:block`}>
              <ServerManager
                api={api}
                uploadImage={uploadImage}
                servers={servers}
                loading={loading}
                onReload={loadAll}
                onMessage={setMsg}
              />
            </div>
            <div className={`${mobileTab === 'codes' ? 'block' : 'hidden'} xl:block`}>
              <GiftCodesManager
                api={api}
                servers={servers}
                codes={codes}
                onReload={loadAll}
                onMessage={setMsg}
              />
            </div>
          </div>

          {/* Right zone — vertical toggle & settings controls */}
          <aside
            className={`${
              mobileTab === 'controls' ? 'block' : 'hidden'
            } xl:block xl:order-3 ${stickyAside}`}
          >
            <SiteControls
              api={api}
              uploadImage={uploadImage}
              pageViews={stats?.pageViews ?? null}
              onMessage={setMsg}
              onViewsChanged={handleViewsChanged}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
