'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Shield,
  Pin,
  ThumbsUp,
  Search,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Check,
  Gift,
  Server as ServerIcon,
  Eye,
  EyeOff,
  Loader2,
  Flag,
  Sparkles,
} from 'lucide-react';

interface ServerRow {
  id: string;
  name: string;
  genre: string;
  description: string;
  is_official: boolean;
  is_pinned: boolean;
  pin_order: number;
  is_online: boolean;
  online_players?: string | number | null;
  show_players?: boolean;
  votes: number;
  is_verified?: boolean;
  request_ref?: string | null;
  country?: string | null;
  file_status?: string | null;
  link_status?: string | null;
  checked_at?: string | null;
  check_note?: string | null;
  banner_url?: string | null;
  code?: string | null;
  download_url?: string | null;
  website_url?: string | null;
  facebook_page_url?: string | null;
  facebook_group_url?: string | null;
  page_url?: string | null;
  group_url?: string | null;
}

interface GiftCode {
  id: string;
  server_id: string;
  code?: string | null;
  code_string?: string | null;
  description?: string | null;
  claim_count?: number | null;
  created_at?: string;
  servers?: { name: string } | null;
}

interface ServerReport {
  id: string;
  server_id: string;
  reason: string;
  detail?: string | null;
  created_at?: string;
  servers?: { name: string } | null;
}

interface Stats {
  totalServers: number;
  pinned: number;
  official: number;
  totalVotes: number;
  totalCodes: number;
  pageViews: number;
}

const emptyServerForm = {
  name: '',
  genre: 'MK',
  description: '',
  is_online: true,
  is_pinned: false,
  pin_order: 99,
  is_official: false,
  show_players: true,
  is_verified: true,
  country: '',
  file_status: 'pending',
  online_players: '',
  votes: 0,
  banner_url: '',
  download_url: '',
  website_url: '',
  facebook_page_url: '',
  facebook_group_url: '',
};

type ServerFormState = typeof emptyServerForm;

const inputCls =
  'w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500';
const labelCls = 'block text-zinc-400 text-xs mb-1';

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

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pinned' | 'official' | 'pending'>('all');

  const [showServerForm, setShowServerForm] = useState(false);
  const [serverForm, setServerForm] = useState<ServerFormState>(emptyServerForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ServerRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [giftServerId, setGiftServerId] = useState('');
  const [giftCodesInput, setGiftCodesInput] = useState('');
  const [giftDesc, setGiftDesc] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteCodeTarget, setDeleteCodeTarget] = useState<GiftCode | null>(null);
  const [codeSearch, setCodeSearch] = useState('');
  const [codeServerFilter, setCodeServerFilter] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [viewsInput, setViewsInput] = useState('');
  const [viewsBusy, setViewsBusy] = useState(false);
  const [upcoming, setUpcoming] = useState({
    enabled: false,
    count: '0',
    genres: '',
    message: '',
    image: '',
  });
  const [upcomingBusy, setUpcomingBusy] = useState(false);
  const [upcomingSaved, setUpcomingSaved] = useState(false);
  const [upcomingImageBusy, setUpcomingImageBusy] = useState(false);
  const [bannerPreviewError, setBannerPreviewError] = useState(false);
  const [maintenance, setMaintenance] = useState({
    enabled: false,
    message: '',
    adminPreview: false,
  });
  const [maintenanceBusy, setMaintenanceBusy] = useState(false);
  const [maintenanceSaved, setMaintenanceSaved] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checkResults, setCheckResults] = useState<Record<string, string>>({});

  // Key เก็บเฉพาะในหน่วยความจำของหน้านี้ — ไม่เขียนลง localStorage/cookie
  // ทุก API call ส่ง x-admin-key ไปให้เซิร์ฟเวอร์ตรวจ ADMIN_SECRET ทุกครั้ง
  const adminKeyRef = useRef('');
  const api = useCallback(async (path: string, options?: RequestInit) => {
    const res = await fetch(path, {
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': adminKeyRef.current,
      },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [sRes, gRes, stRes, rRes, setRes] = await Promise.all([
      api('/api/admin/servers'),
      api('/api/admin/gift-codes'),
      api('/api/admin/stats'),
      api('/api/admin/reports'),
      api('/api/admin/settings'),
    ]);
    if (setRes.ok) {
      const s = setRes.data?.settings ?? {};
      setUpcoming({
        enabled: ['1', 'true'].includes(String(s.upcoming_enabled ?? '').toLowerCase()),
        count: String(s.upcoming_count ?? '0'),
        genres: String(s.upcoming_genres ?? ''),
        message: String(s.upcoming_message ?? ''),
        image: String(s.upcoming_image ?? ''),
      });
      setMaintenance({
        enabled: ['1', 'true'].includes(String(s.maintenance_enabled ?? '').toLowerCase()),
        message: String(s.maintenance_message ?? ''),
        adminPreview: ['1', 'true'].includes(
          String(s.maintenance_admin_preview ?? '').toLowerCase()
        ),
      });
    }
    if (sRes.ok) setServers(sRes.data.servers ?? []);
    if (gRes.ok) setCodes(gRes.data.codes ?? []);
    if (rRes.ok) setReports(rRes.data.reports ?? []);
    if (stRes.ok) {
      setStats(stRes.data);
      setViewsInput(String(stRes.data?.pageViews ?? 0));
    }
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
    const { ok, data } = await api('/api/admin/login', {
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
    setStats(null);
  }

  const filteredServers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return servers.filter((s) => {
      if (filter === 'pinned' && !s.is_pinned) return false;
      if (filter === 'official' && !s.is_official) return false;
      if (filter === 'pending' && s.is_verified !== false) return false;
      if (q && !(s.name ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [servers, search, filter]);

  // จัดกลุ่ม gift codes ตามเซิร์ฟเวอร์ + ค้นหา/กรอง
  const groupedCodes = useMemo(() => {
    const q = codeSearch.trim().toLowerCase();
    const list = codes.filter((c) => {
      if (codeServerFilter && c.server_id !== codeServerFilter) return false;
      if (!q) return true;
      const codeText = (c.code ?? c.code_string ?? '').toLowerCase();
      const descText = (c.description ?? '').toLowerCase();
      const serverText = (c.servers?.name ?? '').toLowerCase();
      return codeText.includes(q) || descText.includes(q) || serverText.includes(q);
    });

    const map = new Map<string, { name: string; items: GiftCode[]; totalClaims: number }>();
    for (const c of list) {
      const name = c.servers?.name ?? 'ไม่ทราบเซิร์ฟเวอร์';
      const entry = map.get(c.server_id) ?? { name, items: [], totalClaims: 0 };
      entry.items.push(c);
      entry.totalClaims += c.claim_count ?? 0;
      map.set(c.server_id, entry);
    }
    return [...map.entries()];
  }, [codes, codeSearch, codeServerFilter]);

  async function handleBannerUpload(file: File) {
    setUploadingBanner(true);
    setMsg('');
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
        setServerForm((f) => ({ ...f, banner_url: data.url }));
      } else {
        setMsg(data?.error || 'อัปโหลดรูปไม่สำเร็จ');
      }
    } catch {
      setMsg('อัปโหลดรูปไม่สำเร็จ');
    } finally {
      setUploadingBanner(false);
    }
  }

  function startAdd() {
    setEditingId(null);
    setServerForm(emptyServerForm);
    setShowServerForm(true);
    setMsg('');
  }

  function startEdit(s: ServerRow) {
    setEditingId(s.id);
    setServerForm({
      name: s.name ?? '',
      genre: s.genre ?? 'MK',
      description: s.description ?? '',
      is_online: s.is_online ?? true,
      is_pinned: s.is_pinned ?? false,
      pin_order: s.pin_order ?? 99,
      is_official: s.is_official ?? false,
      show_players: s.show_players ?? true,
      is_verified: s.is_verified ?? true,
      country: s.country ?? '',
      file_status: s.file_status === 'checked' ? 'checked' : 'pending',
      online_players: s.online_players == null ? '' : String(s.online_players),
      votes: s.votes ?? 0,
      banner_url: s.banner_url ?? '',
      download_url: s.download_url ?? '',
      website_url: s.website_url ?? '',
      facebook_page_url: s.facebook_page_url ?? '',
      facebook_group_url: s.facebook_group_url ?? '',
    });
    setShowServerForm(true);
    setMsg('');
  }

  async function saveServer(e: React.FormEvent) {
    e.preventDefault();
    if (!serverForm.name.trim()) {
      setMsg('กรุณากรอกชื่อเซิร์ฟเวอร์');
      return;
    }
    setMsg('กำลังบันทึกและตรวจลิงก์...');

    const payload: Record<string, unknown> = { ...serverForm };
    const { ok, data } = editingId
      ? await api('/api/admin/servers', {
          method: 'PATCH',
          body: JSON.stringify({ id: editingId, ...payload }),
        })
      : await api('/api/admin/servers', { method: 'POST', body: JSON.stringify(payload) });

    if (ok) {
      setShowServerForm(false);
      const check = data?.autoCheck as { linkStatus?: string } | null | undefined;
      const base = editingId ? 'แก้ไขเซิร์ฟเวอร์แล้ว' : 'เพิ่มเซิร์ฟเวอร์แล้ว';
      const checkMsg =
        check?.linkStatus === 'ok'
          ? ' — ตรวจลิงก์ผ่าน ปรับสถานะเป็น "ตรวจไฟล์แล้ว"'
          : check?.linkStatus === 'warn'
            ? ' — ลิงก์บางส่วนมีปัญหา แต่ยังตั้งเป็น "ตรวจไฟล์แล้ว"'
            : check?.linkStatus === 'fail'
              ? ' — ลิงก์หลักใช้งานไม่ได้ คงสถานะ "รอตรวจสอบ"'
              : '';
      setMsg(`${base}${checkMsg}`);
      await loadAll();
    } else {
      setMsg(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function quickPatch(id: string, fields: Record<string, unknown>) {
    const { ok } = await api('/api/admin/servers', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...fields }),
    });
    if (ok) {
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...fields } as ServerRow : s))
      );
      void loadAll();
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const { ok } = await api('/api/admin/servers', {
      method: 'DELETE',
      body: JSON.stringify({ id: deleteTarget.id }),
    });
    setDeleting(false);
    setDeleteTarget(null);
    if (ok) {
      setMsg('ลบเซิร์ฟเวอร์แล้ว');
      await loadAll();
    } else {
      setMsg('ลบไม่สำเร็จ');
    }
  }

  async function addGiftCodes(e: React.FormEvent) {
    e.preventDefault();
    if (!giftServerId || !giftCodesInput.trim()) {
      setMsg('กรุณาเลือกเซิร์ฟเวอร์และกรอกโค้ด');
      return;
    }
    setGiftBusy(true);
    setMsg('');
    const { ok, data } = await api('/api/admin/gift-codes', {
      method: 'POST',
      body: JSON.stringify({
        server_id: giftServerId,
        codes: giftCodesInput,
        description: giftDesc,
      }),
    });
    setGiftBusy(false);
    if (ok) {
      setGiftCodesInput('');
      setGiftDesc('');
      setMsg(`เพิ่มโค้ดแล้ว ${data?.count ?? ''} รายการ`);
      await loadAll();
    } else {
      setMsg(data?.error || 'เพิ่มโค้ดไม่สำเร็จ');
    }
  }

  async function copyCode(code: string, id: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  }

  async function savePageViews(e: React.FormEvent) {
    e.preventDefault();
    setViewsBusy(true);
    setMsg('');
    const { ok, data } = await api('/api/admin/views', {
      method: 'POST',
      body: JSON.stringify({ page_views: Number(viewsInput) || 0 }),
    });
    setViewsBusy(false);
    if (ok) {
      setMsg(`ตั้งค่าผู้เข้าชมเป็น ${Number(data?.views ?? viewsInput).toLocaleString()} แล้ว`);
      await loadAll();
    } else {
      setMsg(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function handleUpcomingImageUpload(file: File) {
    setUpcomingImageBusy(true);
    setMsg('');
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
        setUpcoming((u) => ({ ...u, image: data.url }));
      } else {
        setMsg(data?.error || 'อัปโหลดรูปไม่สำเร็จ');
      }
    } catch {
      setMsg('อัปโหลดรูปไม่สำเร็จ');
    } finally {
      setUpcomingImageBusy(false);
    }
  }

  async function saveUpcoming(e: React.FormEvent) {
    e.preventDefault();
    setUpcomingBusy(true);
    setUpcomingSaved(false);
    setMsg('');
    const { ok, data } = await api('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({
        upcoming_enabled: upcoming.enabled ? '1' : '0',
        upcoming_count: upcoming.count,
        upcoming_genres: upcoming.genres,
        upcoming_message: upcoming.message,
        upcoming_image: upcoming.image,
      }),
    });
    setUpcomingBusy(false);
    if (ok) {
      setUpcomingSaved(true);
      setMsg('บันทึกการตั้งค่า teaser แล้ว');
      setTimeout(() => setUpcomingSaved(false), 3000);
    } else {
      setMsg(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function saveMaintenance(e: React.FormEvent) {
    e.preventDefault();
    setMaintenanceBusy(true);
    setMaintenanceSaved(false);
    setMsg('');
    const { ok, data } = await api('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({
        maintenance_enabled: maintenance.enabled ? '1' : '0',
        maintenance_message: maintenance.message,
        maintenance_admin_preview: maintenance.adminPreview ? '1' : '0',
      }),
    });
    setMaintenanceBusy(false);
    if (ok) {
      setMaintenanceSaved(true);
      setMsg(maintenance.enabled ? 'เปิดโหมดปิดปรับปรุงเว็บแล้ว' : 'เปิดเว็บกลับมาใช้งานปกติแล้ว');
      setTimeout(() => setMaintenanceSaved(false), 3000);
    } else {
      setMsg(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function checkServerLinks(id: string) {
    setCheckingId(id);
    setMsg('');
    const { ok, data } = await api('/api/admin/check-server', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
    setCheckingId(null);
    if (ok) {
      const statusLabel =
        data.linkStatus === 'ok' ? 'ปกติ' : data.linkStatus === 'warn' ? 'มีลิงก์เตือน' : 'มีลิงก์พัง';
      setCheckResults((prev) => ({
        ...prev,
        [id]: `ตรวจเมื่อ ${new Date(data.checkedAt).toLocaleString('th-TH')} — ผล: ${statusLabel}${data.virusTotalConfigured ? '' : ' (ยังไม่เชื่อม VirusTotal)'}`,
      }));
      setMsg(`ตรวจลิงก์เซิร์ฟเวอร์แล้ว — ผล: ${statusLabel}`);
      void loadAll();
    } else {
      setMsg(data?.error || 'ตรวจลิงก์ไม่สำเร็จ');
    }
  }

  async function deleteReport(id: string) {
    const { ok } = await api('/api/admin/reports', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
    if (ok) setReports((prev) => prev.filter((r) => r.id !== id));
  }

  async function confirmDeleteCode() {
    if (!deleteCodeTarget) return;
    const { ok } = await api('/api/admin/gift-codes', {
      method: 'DELETE',
      body: JSON.stringify({ id: deleteCodeTarget.id }),
    });
    setDeleteCodeTarget(null);
    if (ok) await loadAll();
  }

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

  /* ---------- Dashboard ---------- */
  const statCards = [
    { label: 'เซิร์ฟทั้งหมด', value: stats?.totalServers ?? '—', icon: ServerIcon, color: 'text-zinc-300' },
    { label: 'ปักหมุด', value: stats?.pinned ?? '—', icon: Pin, color: 'text-red-400' },
    { label: 'Official', value: stats?.official ?? '—', icon: Shield, color: 'text-blue-400' },
    { label: 'โหวตรวม', value: (stats?.totalVotes ?? 0).toLocaleString(), icon: ThumbsUp, color: 'text-amber-400' },
    { label: 'Gift Codes', value: stats?.totalCodes ?? '—', icon: Gift, color: 'text-emerald-400' },
    { label: 'ผู้เข้าชม', value: (stats?.pageViews ?? 0).toLocaleString(), icon: Eye, color: 'text-sky-400' },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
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
            onClick={handleLogout}
            className="text-xs text-zinc-400 hover:text-white border border-zinc-700 hover:border-red-500/60 rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> ออกจากระบบ
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {msg && (
          <div className="bg-zinc-900 border border-zinc-800 text-sm text-zinc-300 rounded-xl px-4 py-2.5">
            {msg}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {statCards.map((c) => (
            <div
              key={c.label}
              className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center gap-3"
            >
              <c.icon className={`w-6 h-6 ${c.color} shrink-0`} />
              <div>
                <div className="text-xl font-extrabold text-white leading-none">{c.value}</div>
                <div className="text-[11px] text-zinc-500 mt-1">{c.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ตั้งค่าตัวเลขผู้เข้าชมเริ่มต้น */}
        <form
          onSubmit={savePageViews}
          className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3"
        >
          <span className="text-xs text-zinc-400">
            ตั้งค่าตัวเลขผู้เข้าชมเริ่มต้น (page_views)
          </span>
          <input
            type="number"
            min={0}
            value={viewsInput}
            onChange={(e) => setViewsInput(e.target.value)}
            className={`${inputCls} w-36`}
          />
          <button
            type="submit"
            disabled={viewsBusy}
            className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
          >
            {viewsBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            บันทึก
          </button>
          <span className="text-[11px] text-zinc-500">
            ใช้เมื่อต้องการปรับฐานตัวเลข เช่น เริ่มนับใหม่หรือใส่ยอดย้อนหลัง
          </span>
        </form>

        {/* ตั้งค่า Teaser "เซิร์ฟใหม่กำลังจะลง" */}
        <form
          onSubmit={saveUpcoming}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" /> กล่องแจ้งเตือน &quot;เซิร์ฟใหม่กำลังจะลง&quot;
          </h2>

          <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={upcoming.enabled}
              onChange={(e) => setUpcoming({ ...upcoming, enabled: e.target.checked })}
              className="accent-amber-500"
            />
            แสดงกล่องแจ้งเตือนบนหน้าแรก
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>จำนวนเซิร์ฟที่กำลังจะลง</label>
              <input
                type="number"
                min={0}
                max={99}
                className={inputCls}
                value={upcoming.count}
                onChange={(e) => setUpcoming({ ...upcoming, count: e.target.value })}
                placeholder="เช่น 2"
              />
            </div>
            <div>
              <label className={labelCls}>แนวเซิร์ฟ (คั่นด้วย , )</label>
              <input
                className={inputCls}
                value={upcoming.genres}
                onChange={(e) => setUpcoming({ ...upcoming, genres: e.target.value })}
                placeholder="เช่น เกราะเหล็ก, MK, ลุกหมอบไว"
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>ข้อความประกาศ (เว้นว่าง = ใช้ข้อความอัตโนมัติ)</label>
            <textarea
              rows={2}
              maxLength={500}
              className={inputCls}
              value={upcoming.message}
              onChange={(e) => setUpcoming({ ...upcoming, message: e.target.value })}
              placeholder="เช่น เซิร์ฟใหม่สายปืนโหดกำลังจะมา พบกันเร็วๆ นี้!"
            />
          </div>

          <div>
            <label className={labelCls}>รูปภาพในกล่องแจ้งเตือน (ไม่บังคับ)</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                className={`${inputCls} flex-1 min-w-48`}
                value={upcoming.image}
                onChange={(e) => setUpcoming({ ...upcoming, image: e.target.value })}
                placeholder="https://... หรือ /warzth_banner.jpg"
              />
              <label
                className={`shrink-0 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-semibold px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${upcomingImageBusy ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
              >
                {upcomingImageBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                อัปโหลดรูปภาพ
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpcomingImageUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
              {upcoming.image && (
                <button
                  type="button"
                  onClick={() => setUpcoming((u) => ({ ...u, image: '' }))}
                  className="shrink-0 text-xs text-red-400 hover:text-red-300 font-semibold cursor-pointer"
                >
                  ลบรูป
                </button>
              )}
            </div>
            {upcoming.image && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={upcoming.image}
                alt="teaser preview"
                className="mt-2 h-20 w-36 object-cover rounded-lg border border-zinc-700 bg-zinc-800"
              />
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={upcomingBusy}
              className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-sm font-bold px-5 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              {upcomingBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              บันทึกการตั้งค่า
            </button>
            {upcomingSaved && (
              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> บันทึกสำเร็จ
              </span>
            )}
          </div>
        </form>

        {/* โหมดปิดปรับปรุงเว็บ (Maintenance Mode) */}
        <form
          onSubmit={saveMaintenance}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-red-400" /> โหมดปิดปรับปรุงเว็บ (Maintenance Mode)
          </h2>

          <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={maintenance.enabled}
              onChange={(e) => setMaintenance({ ...maintenance, enabled: e.target.checked })}
              className="accent-red-500"
            />
            ปิดเว็บชั่วคราว — ผู้ใช้งานเห็นหน้า &quot;กำลังอัปเดต&quot; (หน้าแอดมินยังใช้ได้ปกติ)
          </label>

          <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={maintenance.adminPreview}
              onChange={(e) =>
                setMaintenance({ ...maintenance, adminPreview: e.target.checked })
              }
              className="accent-sky-500"
            />
            แอดมินดูหน้าเว็บได้ขณะปิดอัปเดต (ต้องล็อกอินหน้านี้ก่อน)
          </label>

          <div>
            <label className={labelCls}>ข้อความแจ้งเตือน (เว้นว่าง = ข้อความเริ่มต้น)</label>
            <textarea
              rows={2}
              maxLength={500}
              className={inputCls}
              value={maintenance.message}
              onChange={(e) => setMaintenance({ ...maintenance, message: e.target.value })}
              placeholder="เช่น ระบบกำลังอัปเดตเซิร์ฟเวอร์ใหม่ กลับมาในอีกสักครู่ครับ"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={maintenanceBusy}
              className={`text-sm font-bold px-5 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                maintenance.enabled
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {maintenanceBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              {maintenance.enabled ? 'เปิดโหมดปิดเว็บ' : 'ปิดโหมด — เปิดเว็บปกติ'}
            </button>
            {maintenanceSaved && (
              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> บันทึกสำเร็จ
              </span>
            )}
          </div>
        </form>

        {/* ===== Servers ===== */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ServerIcon className="w-4 h-4 text-red-500" /> จัดการเซิร์ฟเวอร์
            </h2>
            <button
              onClick={startAdd}
              className="bg-red-600 hover:bg-red-500 text-white text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> เพิ่มเซิร์ฟ
            </button>
          </div>

          {/* Search + filter */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div className="relative flex-1 min-w-48">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อเซิร์ฟ..."
                className={`${inputCls} pl-9`}
              />
            </div>
            {(['all', 'pinned', 'official', 'pending'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  filter === f
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-700'
                }`}
              >
                {f === 'all' ? 'ทั้งหมด' : f === 'pinned' ? 'ปักหมุด' : f === 'official' ? 'Official' : 'รอยืนยัน'}
              </button>
            ))}
          </div>

          {/* Add/Edit form */}
          {showServerForm && (
            <form
              onSubmit={saveServer}
              className="mb-5 bg-zinc-800/60 border border-zinc-700 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <div className="sm:col-span-2">
                <label className={labelCls}>ชื่อเซิร์ฟเวอร์ *</label>
                <input
                  className={inputCls}
                  value={serverForm.name}
                  onChange={(e) => setServerForm({ ...serverForm, name: e.target.value })}
                  placeholder="เช่น WZ TH: Limited Edition"
                />
              </div>
              <div>
                <label className={labelCls}>แนวเซิร์ฟ (genre)</label>
                <input
                  className={inputCls}
                  value={serverForm.genre}
                  onChange={(e) => setServerForm({ ...serverForm, genre: e.target.value })}
                  placeholder="MK / เกราะเหล็ก / ..."
                />
              </div>
              <div>
                <label className={labelCls}>ประเทศ/โซน (เว้นว่าง = ไทย)</label>
                <input
                  className={inputCls}
                  value={serverForm.country}
                  onChange={(e) => setServerForm({ ...serverForm, country: e.target.value })}
                  placeholder="เช่น เวียดนาม, ลาว"
                />
              </div>
              <div>
                <label className={labelCls}>สถานะตรวจสอบไฟล์</label>
                <select
                  className={inputCls}
                  value={serverForm.file_status}
                  onChange={(e) =>
                    setServerForm({
                      ...serverForm,
                      file_status: e.target.value === 'checked' ? 'checked' : 'pending',
                    })
                  }
                >
                  <option value="pending">รอตรวจสอบ</option>
                  <option value="checked">ตรวจสอบไฟล์แล้ว</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>ลำดับปักหมุด</label>
                <input
                  type="number"
                  className={inputCls}
                  value={serverForm.pin_order}
                  onChange={(e) =>
                    setServerForm({ ...serverForm, pin_order: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div>
                <label className={labelCls}>จำนวนผู้เล่นออนไลน์ (เช่น 500+, 1,200)</label>
                <input
                  className={inputCls}
                  value={serverForm.online_players}
                  onChange={(e) => setServerForm({ ...serverForm, online_players: e.target.value })}
                  placeholder="500+"
                />
              </div>
              <div>
                <label className={labelCls}>จำนวนโหวต (votes)</label>
                <input
                  type="number"
                  className={inputCls}
                  value={serverForm.votes}
                  onChange={(e) =>
                    setServerForm({ ...serverForm, votes: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>รายละเอียด</label>
                <input
                  className={inputCls}
                  value={serverForm.description}
                  onChange={(e) => setServerForm({ ...serverForm, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serverForm.is_online}
                    onChange={(e) => setServerForm({ ...serverForm, is_online: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  Online
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serverForm.is_pinned}
                    onChange={(e) => setServerForm({ ...serverForm, is_pinned: e.target.checked })}
                    className="accent-red-500"
                  />
                  ปักหมุด
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={serverForm.is_official}
                    onChange={(e) => setServerForm({ ...serverForm, is_official: e.target.checked })}
                    className="accent-blue-500"
                  />
                  Official
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300 col-span-2">
                  <input
                    type="checkbox"
                    checked={serverForm.show_players}
                    onChange={(e) => setServerForm({ ...serverForm, show_players: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  แสดงจำนวนผู้เล่นบนหน้าเว็บ
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300 col-span-2">
                  <input
                    type="checkbox"
                    checked={serverForm.is_verified}
                    onChange={(e) => setServerForm({ ...serverForm, is_verified: e.target.checked })}
                    className="accent-emerald-500"
                  />
                  ยืนยันตัวตนแล้ว / แสดงบนหน้าเว็บ
                </label>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelCls}>ลิงก์รูป Banner (URL)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className={`${inputCls} flex-1 min-w-48`}
                    value={serverForm.banner_url}
                    onChange={(e) => {
                      setServerForm({ ...serverForm, banner_url: e.target.value });
                      setBannerPreviewError(false);
                    }}
                    placeholder="https://... หรือ /warzth_banner.jpg"
                  />
                  <label className={`shrink-0 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-semibold px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${uploadingBanner ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                    {uploadingBanner ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    อัปโหลดรูปภาพ
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleBannerUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {serverForm.banner_url && (
                  <div className="mt-2">
                    {bannerPreviewError ? (
                      <div className="flex flex-wrap items-center gap-2 bg-red-950/40 border border-red-500/40 rounded-lg px-3 py-2">
                        <span className="text-[11px] text-red-300">
                          โหลดรูปตัวอย่างไม่สำเร็จ — ตรวจลิงก์ต้นทางหรืออัปโหลดรูปใหม่แทน
                        </span>
                        <a
                          href={serverForm.banner_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-sky-400 hover:text-sky-300 underline underline-offset-2"
                        >
                          เปิดลิงก์รูปต้นทาง ↗
                        </a>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={serverForm.banner_url}
                          alt="banner preview"
                          className="h-14 w-28 object-cover rounded-lg border border-zinc-700 bg-zinc-800"
                          onError={() => setBannerPreviewError(true)}
                        />
                        <span className="text-[11px] text-zinc-500">ตัวอย่างรูป — รองรับ .jpg .png .webp (≤5MB)</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {(
                [
                  ['facebook_page_url', 'ลิงก์เพจ'],
                  ['facebook_group_url', 'ลิงก์กลุ่ม'],
                  ['download_url', 'ลิงก์ดาวน์โหลด'],
                  ['website_url', 'ลิงก์เว็บไซต์'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className={labelCls}>{label}</label>
                  <input
                    className={inputCls}
                    value={serverForm[field]}
                    onChange={(e) => setServerForm({ ...serverForm, [field]: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              ))}
              <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="bg-red-600 hover:bg-red-500 text-white text-sm font-bold px-5 py-2 rounded-lg transition cursor-pointer"
                >
                  {editingId ? 'บันทึกการแก้ไข' : 'เพิ่มเซิร์ฟเวอร์'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowServerForm(false)}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm px-4 py-2 rounded-lg transition cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-zinc-500 border-b border-zinc-800">
                  <th className="py-2 pr-3">เซิร์ฟเวอร์</th>
                  <th className="py-2 pr-3">สถานะ</th>
                  <th className="py-2 pr-3 text-right">ผู้เล่น</th>
                  <th className="py-2 pr-3 text-right">โหวต</th>
                  <th className="py-2 pr-3">ปักหมุด</th>
                  <th className="py-2 pr-3">Official</th>
                  <th className="py-2 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredServers.map((s) => (
                  <tr key={s.id} className="border-b border-zinc-800/60 hover:bg-zinc-800/40">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white flex items-center gap-2 flex-wrap">
                        {s.name}
                        {s.is_verified === false && (
                          <span className="bg-amber-500/15 text-amber-400 border border-amber-500/40 text-[10px] font-bold px-1.5 py-0.5 rounded">
                            รอยืนยัน
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-1.5">
                        <span>
                          {s.genre || 'อื่นๆ'} · ลำดับ {s.pin_order}
                          {s.request_ref ? ` · ${s.request_ref}` : ''}
                        </span>
                        {s.country &&
                          s.country.trim() &&
                          !['ไทย', 'th', 'thailand'].includes(s.country.trim().toLowerCase()) && (
                            <span className="bg-sky-500/15 text-sky-400 border border-sky-500/40 text-[10px] font-bold px-1.5 py-0.5 rounded">
                              {s.country.trim()}
                            </span>
                          )}
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            s.file_status === 'checked'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {s.file_status === 'checked' ? 'ตรวจไฟล์แล้ว' : 'รอตรวจสอบ'}
                        </span>
                        {s.link_status === 'ok' && (
                          <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-bold px-1.5 py-0.5 rounded">
                            ลิงก์ปกติ
                          </span>
                        )}
                        {s.link_status === 'warn' && (
                          <span className="bg-amber-500/15 text-amber-400 text-[10px] font-bold px-1.5 py-0.5 rounded">
                            ลิงก์เตือน
                          </span>
                        )}
                        {s.link_status === 'fail' && (
                          <span className="bg-red-500/15 text-red-400 text-[10px] font-bold px-1.5 py-0.5 rounded">
                            ลิงก์พัง
                          </span>
                        )}
                      </div>
                      {checkResults[s.id] && (
                        <div className="text-[10px] text-zinc-500 mt-0.5">{checkResults[s.id]}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <button
                        onClick={() => quickPatch(s.id, { is_online: !s.is_online })}
                        className={`text-[11px] font-bold px-2 py-1 rounded cursor-pointer transition ${
                          s.is_online
                            ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                            : 'bg-red-500/15 text-red-400 hover:bg-red-500/25'
                        }`}
                        title="คลิกเพื่อสลับสถานะ"
                      >
                        {s.is_online ? 'Online' : 'Offline'}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3 text-right">
                      <button
                        onClick={() =>
                          quickPatch(s.id, { show_players: !(s.show_players ?? true) })
                        }
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded cursor-pointer transition ${
                          s.show_players === false
                            ? 'bg-zinc-800 text-zinc-500 line-through'
                            : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                        }`}
                        title="คลิกเพื่อเปิด/ปิดการแสดงจำนวนผู้เล่น"
                      >
                        {s.show_players === false ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        {String(s.online_players ?? '0')}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3 text-right text-zinc-300">
                      {(s.votes ?? 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3">
                      <button
                        onClick={() => quickPatch(s.id, { is_pinned: !s.is_pinned })}
                        className={`text-[11px] font-bold px-2 py-1 rounded cursor-pointer transition ${
                          s.is_pinned
                            ? 'bg-red-500 text-white'
                            : 'bg-zinc-800 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {s.is_pinned ? 'ปักหมุด' : '—'}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3">
                      <button
                        onClick={() => quickPatch(s.id, { is_official: !s.is_official })}
                        className={`text-[11px] font-bold px-2 py-1 rounded cursor-pointer transition ${
                          s.is_official
                            ? 'bg-blue-600 text-white'
                            : 'bg-zinc-800 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {s.is_official ? 'Official' : '—'}
                      </button>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        {s.is_verified === false && (
                          <button
                            onClick={() => quickPatch(s.id, { is_verified: true })}
                            className="px-2 py-1.5 text-[11px] font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                            title="ยืนยันตัวตนแล้ว / อนุมัติขึ้นหน้าเว็บ"
                          >
                            อนุมัติ
                          </button>
                        )}
                        <button
                          onClick={() => void checkServerLinks(s.id)}
                          disabled={checkingId === s.id}
                          className="p-1.5 text-zinc-400 hover:text-sky-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer disabled:opacity-50"
                          title="ตรวจลิงก์/ไฟล์จริง"
                        >
                          {checkingId === s.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Search className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => startEdit(s)}
                          className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                          title="แก้ไข"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(s)}
                          className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                          title="ลบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredServers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-zinc-500 text-sm">
                      {loading ? 'กำลังโหลด...' : 'ไม่พบเซิร์ฟเวอร์'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ===== Gift Codes ===== */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
            <Gift className="w-4 h-4 text-emerald-400" /> จัดการ Gift Codes
          </h2>

          <form
            onSubmit={addGiftCodes}
            className="mb-5 bg-zinc-800/60 border border-zinc-700 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            <div className="sm:col-span-2">
              <label className={labelCls}>เซิร์ฟเวอร์</label>
              <select
                className={inputCls}
                value={giftServerId}
                onChange={(e) => setGiftServerId(e.target.value)}
              >
                <option value="">— เลือกเซิร์ฟเวอร์ —</option>
                {servers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>คำอธิบาย/ของรางวัล (ไม่บังคับ)</label>
              <input
                className={inputCls}
                value={giftDesc}
                onChange={(e) => setGiftDesc(e.target.value)}
                placeholder="เช่น 100 coins"
              />
            </div>
            <div>
              <label className={labelCls}>โค้ด (หลายโค้ดคั่นบรรทัดได้)</label>
              <input
                className={inputCls}
                value={giftCodesInput}
                onChange={(e) => setGiftCodesInput(e.target.value)}
                placeholder="CODE1&#10;CODE2"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <button
                type="submit"
                disabled={giftBusy}
                className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold px-5 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              >
                {giftBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <Plus className="w-4 h-4" /> เพิ่มโค้ด
              </button>
            </div>
          </form>

          {/* Search + filter gift codes */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div className="relative flex-1 min-w-48">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={codeSearch}
                onChange={(e) => setCodeSearch(e.target.value)}
                placeholder="ค้นหารหัสโค้ด / ของรางวัล / ชื่อเซิร์ฟ..."
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              value={codeServerFilter}
              onChange={(e) => setCodeServerFilter(e.target.value)}
              className={`${inputCls} w-auto min-w-44`}
            >
              <option value="">— ทุกเซิร์ฟเวอร์ —</option>
              {servers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Codes grouped by server */}
          <div className="space-y-4">
            {groupedCodes.map(([serverId, group]) => (
              <div
                key={serverId}
                className="bg-zinc-800/40 border border-zinc-800 rounded-xl overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-800/70 border-b border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Gift className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-white text-sm">{group.name}</span>
                    <span className="text-[11px] text-zinc-500">
                      {group.items.length} โค้ด · ถูกรับแล้ว {group.totalClaims.toLocaleString()} ครั้ง
                    </span>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-zinc-500 border-b border-zinc-800/60">
                        <th className="py-2 px-4">รหัสโค้ด</th>
                        <th className="py-2 px-4">ของรางวัล / คำอธิบาย</th>
                        <th className="py-2 px-4 text-right">ถูกรับแล้ว</th>
                        <th className="py-2 px-4 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((c) => (
                        <tr key={c.id} className="border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30">
                          <td className="py-2 px-4">
                            <code className="text-emerald-300 font-mono font-bold text-sm">
                              {c.code ?? c.code_string}
                            </code>
                          </td>
                          <td className="py-2 px-4 text-zinc-400 text-xs">
                            {c.description || '—'}
                          </td>
                          <td className="py-2 px-4 text-right text-zinc-300 text-xs font-semibold">
                            {(c.claim_count ?? 0).toLocaleString()} ครั้ง
                          </td>
                          <td className="py-2 px-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => copyCode(c.code ?? c.code_string ?? '', c.id)}
                                className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                                title="คัดลอกโค้ด"
                              >
                                {copiedId === c.id ? (
                                  <Check className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                onClick={() => setDeleteCodeTarget(c)}
                                className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                                title="ลบโค้ด"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            {codes.length === 0 && (
              <div className="text-center text-zinc-500 text-sm py-6">
                ยังไม่มี gift code — เพิ่มได้จากฟอร์มด้านบน
              </div>
            )}
            {codes.length > 0 && groupedCodes.length === 0 && (
              <div className="text-center text-zinc-500 text-sm py-6">
                ไม่พบโค้ดที่ตรงกับเงื่อนไขการค้นหา/กรอง
              </div>
            )}
          </div>
        </section>

        {/* ===== Reports ===== */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" /> รายงานปัญหาเซิร์ฟเวอร์
              {reports.length > 0 && (
                <span className="bg-red-500/15 text-red-400 border border-red-500/40 text-[11px] font-bold px-2 py-0.5 rounded-full">
                  {reports.length}
                </span>
              )}
            </h2>
          </div>

          <div className="space-y-2">
            {reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-2 bg-zinc-800/50 border border-zinc-800 rounded-lg px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white text-sm">
                      {r.servers?.name ?? 'ไม่ทราบเซิร์ฟเวอร์'}
                    </span>
                    <span className="bg-red-500/15 text-red-400 border border-red-500/40 text-[10px] font-bold px-1.5 py-0.5 rounded">
                      {r.reason}
                    </span>
                  </div>
                  {r.detail && (
                    <p className="text-xs text-zinc-400 mt-1 whitespace-pre-line">{r.detail}</p>
                  )}
                  <p className="text-[11px] text-zinc-500 mt-1">
                    {r.created_at ? new Date(r.created_at).toLocaleString('th-TH') : ''}
                  </p>
                </div>
                <button
                  onClick={() => deleteReport(r.id)}
                  className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer shrink-0"
                  title="ลบรายงาน (ตรวจสอบแล้ว)"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {reports.length === 0 && (
              <div className="text-center text-zinc-500 text-sm py-6">
                ยังไม่มีรายงานปัญหา
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Delete server confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5">
            <h3 className="text-white font-bold mb-1">ลบเซิร์ฟเวอร์?</h3>
            <p className="text-sm text-zinc-400 mb-4">
              ต้องการลบ <span className="text-white font-semibold">{deleteTarget.name}</span> จริงหรือไม่
              การกระทำนี้ไม่สามารถย้อนกลับได้
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold cursor-pointer flex items-center gap-1.5"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                ลบเลย
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete code confirm */}
      {deleteCodeTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5">
            <h3 className="text-white font-bold mb-1">ลบโค้ด?</h3>
            <p className="text-sm text-zinc-400 mb-4">
              ลบโค้ด{' '}
              <code className="text-emerald-300">
                {deleteCodeTarget.code ?? deleteCodeTarget.code_string}
              </code>{' '}
              ใช่หรือไม่
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteCodeTarget(null)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                onClick={confirmDeleteCode}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold cursor-pointer"
              >
                ลบเลย
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
