'use client';

import { memo, useEffect, useState } from 'react';
import {
  Check,
  Eye,
  Loader2,
  MousePointer2,
  Plus,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  CURSOR_THEME_OPTIONS,
  broadcastCursorTheme,
  normalizeCursorTheme,
  type CursorTheme,
} from '@/lib/cursor-theme';
import { inputCls, labelCls, type AdminApi, type UploadImage } from './types';

interface SiteControlsProps {
  api: AdminApi;
  uploadImage: UploadImage;
  pageViews: number | null;
  onMessage: (message: string) => void;
  onViewsChanged: (views: number) => void;
}

type UpcomingState = {
  enabled: boolean;
  count: string;
  genres: string;
  message: string;
  image: string;
};

type MaintenanceState = {
  enabled: boolean;
  message: string;
  adminPreview: boolean;
};

function isTruthySetting(value: unknown): boolean {
  return ['1', 'true'].includes(String(value ?? '').toLowerCase());
}

function SavedBadge() {
  return (
    <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
      <Check className="w-3.5 h-3.5" /> บันทึกสำเร็จ
    </span>
  );
}

function SiteControls({
  api,
  uploadImage,
  pageViews,
  onMessage,
  onViewsChanged,
}: SiteControlsProps) {
  const [upcoming, setUpcoming] = useState<UpcomingState>({
    enabled: false,
    count: '0',
    genres: '',
    message: '',
    image: '',
  });
  const [upcomingBusy, setUpcomingBusy] = useState(false);
  const [upcomingSaved, setUpcomingSaved] = useState(false);
  const [upcomingImageBusy, setUpcomingImageBusy] = useState(false);

  const [maintenance, setMaintenance] = useState<MaintenanceState>({
    enabled: false,
    message: '',
    adminPreview: false,
  });
  const [maintenanceBusy, setMaintenanceBusy] = useState(false);
  const [maintenanceSaved, setMaintenanceSaved] = useState(false);

  const [viewsDraft, setViewsDraft] = useState<string | null>(null);
  const [viewsBusy, setViewsBusy] = useState(false);
  const viewsInput = viewsDraft ?? (pageViews === null ? '' : String(pageViews));

  const [cursorTheme, setCursorTheme] = useState<CursorTheme>('default');
  const [cursorBusy, setCursorBusy] = useState(false);
  const [cursorSaved, setCursorSaved] = useState(false);

  // โหลดค่าตั้งค่าครั้งเดียวตอนเข้าหน้าแอดมิน (แยกจากตารางเซิร์ฟเวอร์)
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { ok, data } = await api<{ settings?: Record<string, string> }>(
        '/api/admin/settings'
      );
      if (cancelled || !ok) return;
      const s = data.settings ?? {};
      setUpcoming({
        enabled: isTruthySetting(s.upcoming_enabled),
        count: String(s.upcoming_count ?? '0'),
        genres: String(s.upcoming_genres ?? ''),
        message: String(s.upcoming_message ?? ''),
        image: String(s.upcoming_image ?? ''),
      });
      setMaintenance({
        enabled: isTruthySetting(s.maintenance_enabled),
        message: String(s.maintenance_message ?? ''),
        adminPreview: isTruthySetting(s.maintenance_admin_preview),
      });
      setCursorTheme(normalizeCursorTheme(s.cursor_theme));
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  async function handleUpcomingImageUpload(file: File) {
    setUpcomingImageBusy(true);
    onMessage('');
    const result = await uploadImage(file);
    setUpcomingImageBusy(false);
    if (result.ok && result.url) {
      setUpcoming((u) => ({ ...u, image: result.url ?? '' }));
    } else {
      onMessage(result.error || 'อัปโหลดรูปไม่สำเร็จ');
    }
  }

  async function saveUpcoming(e: React.FormEvent) {
    e.preventDefault();
    setUpcomingBusy(true);
    setUpcomingSaved(false);
    const { ok, data } = await api<{ error?: string }>('/api/admin/settings', {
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
      onMessage('บันทึกการตั้งค่า teaser แล้ว');
      setTimeout(() => setUpcomingSaved(false), 3000);
    } else {
      onMessage(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function saveMaintenance(e: React.FormEvent) {
    e.preventDefault();
    setMaintenanceBusy(true);
    setMaintenanceSaved(false);
    const { ok, data } = await api<{ error?: string }>('/api/admin/settings', {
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
      onMessage(
        maintenance.enabled ? 'เปิดโหมดปิดปรับปรุงเว็บแล้ว' : 'เปิดเว็บกลับมาใช้งานปกติแล้ว'
      );
      setTimeout(() => setMaintenanceSaved(false), 3000);
    } else {
      onMessage(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function savePageViews(e: React.FormEvent) {
    e.preventDefault();
    setViewsBusy(true);
    onMessage('');
    const { ok, data } = await api<{ views?: number; error?: string }>('/api/admin/views', {
      method: 'POST',
      body: JSON.stringify({ page_views: Number(viewsInput) || 0 }),
    });
    setViewsBusy(false);
    if (ok) {
      const savedViews = Number(data?.views ?? viewsInput) || 0;
      onViewsChanged(savedViews);
      setViewsDraft(null);
      onMessage(`ตั้งค่าผู้เข้าชมเป็น ${savedViews.toLocaleString()} แล้ว`);
    } else {
      onMessage(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function saveCursorTheme(e: React.FormEvent) {
    e.preventDefault();
    setCursorBusy(true);
    setCursorSaved(false);
    const { ok, data } = await api<{ error?: string }>('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify({ cursor_theme: cursorTheme }),
    });
    setCursorBusy(false);
    if (ok) {
      broadcastCursorTheme(cursorTheme);
      setCursorSaved(true);
      onMessage(
        cursorTheme === 'default'
          ? 'เปลี่ยนรูปเมาส์กลับเป็นค่าเริ่มต้นแล้ว'
          : 'บันทึกรูปเมาส์สายฟ้าไฟฟ้าแล้ว — แสดงผลบนเว็บหลักทันที'
      );
      setTimeout(() => setCursorSaved(false), 3000);
    } else {
      onMessage(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  const selectedCursor =
    CURSOR_THEME_OPTIONS.find((option) => option.value === cursorTheme) ??
    CURSOR_THEME_OPTIONS[0];

  return (
    <div id="admin-controls" className="space-y-3 scroll-mt-28">
      {/* กล่องแจ้งเตือน "เซิร์ฟใหม่กำลังจะลง" */}
      <form
        onSubmit={saveUpcoming}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
      >
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" /> กล่องแจ้งเตือน
          &quot;เซิร์ฟใหม่กำลังจะลง&quot;
        </h2>

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={upcoming.enabled}
            onChange={(e) => setUpcoming({ ...upcoming, enabled: e.target.checked })}
            className="accent-amber-500"
          />
          แสดงกล่องแจ้งเตือนบนหน้าแรก
        </label>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>จำนวนเซิร์ฟที่จะลง</label>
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
              placeholder="เกราะเหล็ก, MK"
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>ข้อความประกาศ (เว้นว่าง = ข้อความอัตโนมัติ)</label>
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
              className={`${inputCls} flex-1 min-w-36`}
              value={upcoming.image}
              onChange={(e) => setUpcoming({ ...upcoming, image: e.target.value })}
              placeholder="https://... หรือ /banner.jpg"
            />
            <label
              className={`shrink-0 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-[11px] font-semibold px-3 py-2 rounded-lg transition flex items-center gap-1.5 ${
                upcomingImageBusy ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              {upcomingImageBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              อัปโหลด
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
                className="shrink-0 text-[11px] text-red-400 hover:text-red-300 font-semibold cursor-pointer"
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

        <div className="flex items-center gap-3 pt-0.5">
          <button
            type="submit"
            disabled={upcomingBusy}
            className="bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-bold px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
          >
            {upcomingBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            บันทึกการตั้งค่า
          </button>
          {upcomingSaved && <SavedBadge />}
        </div>
      </form>

      {/* โหมดปิดปรับปรุงเว็บ (Maintenance Mode) */}
      <form
        onSubmit={saveMaintenance}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
      >
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Shield className="w-4 h-4 text-red-400 shrink-0" /> โหมดปิดปรับปรุงเว็บ
          (Maintenance)
        </h2>

        <label className="flex items-start gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={maintenance.enabled}
            onChange={(e) => setMaintenance({ ...maintenance, enabled: e.target.checked })}
            className="accent-red-500 mt-0.5"
          />
          <span>
            ปิดเว็บชั่วคราว — ผู้ใช้เห็นหน้า &quot;กำลังอัปเดต&quot; (หน้าแอดมินยังใช้ได้)
          </span>
        </label>

        <label className="flex items-start gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={maintenance.adminPreview}
            onChange={(e) =>
              setMaintenance({ ...maintenance, adminPreview: e.target.checked })
            }
            className="accent-sky-500 mt-0.5"
          />
          <span>แอดมินดูหน้าเว็บได้ขณะปิดอัปเดต</span>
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

        <div className="flex items-center gap-3 pt-0.5">
          <button
            type="submit"
            disabled={maintenanceBusy}
            className={`text-xs font-bold px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              maintenance.enabled
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {maintenanceBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {maintenance.enabled ? 'เปิดโหมดปิดเว็บ' : 'ปิดโหมด — เปิดเว็บปกติ'}
          </button>
          {maintenanceSaved && <SavedBadge />}
        </div>
      </form>

      {/* ตั้งค่าตัวเลขผู้เข้าชม / การอัปเดต */}
      <form
        onSubmit={savePageViews}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
      >
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Eye className="w-4 h-4 text-sky-400 shrink-0" /> ตั้งค่าตัวเลขผู้เข้าชม / การอัปเดต
        </h2>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            value={viewsInput}
            onChange={(e) => setViewsDraft(e.target.value)}
            className={`${inputCls} flex-1 min-w-0`}
            aria-label="จำนวนผู้เข้าชมเริ่มต้น"
          />
          <button
            type="submit"
            disabled={viewsBusy}
            className="shrink-0 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
          >
            {viewsBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            บันทึก
          </button>
        </div>
        <p className="text-[11px] text-zinc-500 leading-relaxed">
          ปรับฐานตัวเลขผู้เข้าชม (page_views) เช่น เริ่มนับใหม่หรือใส่ยอดย้อนหลัง
        </p>
      </form>

      {/* รูปเมาส์สายฟ้าไฟฟ้านีออน */}
      <form
        onSubmit={saveCursorTheme}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2.5"
      >
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <MousePointer2 className="w-4 h-4 text-cyan-400 shrink-0" /> รูปเมาส์สายฟ้าไฟฟ้า
          (Cursor)
        </h2>

        <div className="grid grid-cols-3 gap-2">
          {CURSOR_THEME_OPTIONS.map((option) => {
            const active = cursorTheme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setCursorTheme(option.value)}
                aria-pressed={active}
                className={`rounded-xl border p-2 flex flex-col items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? option.value === 'bolt-violet'
                      ? 'border-violet-400 bg-violet-500/15 text-white shadow-lg shadow-violet-500/10'
                      : option.value === 'bolt-cyan'
                        ? 'border-cyan-400 bg-cyan-500/15 text-white shadow-lg shadow-cyan-500/10'
                        : 'border-zinc-400 bg-zinc-700/50 text-white'
                    : 'border-zinc-700 bg-zinc-800/50 text-zinc-400 hover:border-zinc-500'
                }`}
              >
                <span className="h-9 flex items-center justify-center">
                  {option.preview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={option.preview}
                      alt={option.label}
                      width={32}
                      height={32}
                      className="w-8 h-8 object-contain drop-shadow-[0_0_6px_rgba(34,211,238,0.45)]"
                    />
                  ) : (
                    <MousePointer2 className="w-7 h-7 text-zinc-500" />
                  )}
                </span>
                <span className="text-[10px] font-semibold leading-tight text-center">
                  {option.label}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-zinc-500 leading-relaxed">
          {selectedCursor.description} — ใช้บนคอมพิวเตอร์เท่านั้น
          ระบบปิดให้อัตโนมัติบนหน้าจอสัมผัส/มือถือ และแสดงผลบนเว็บหลักทันทีเมื่อบันทึก
        </p>

        <div className="flex items-center gap-3 pt-0.5">
          <button
            type="submit"
            disabled={cursorBusy}
            className="bg-gradient-to-r from-cyan-500 to-violet-500 hover:from-cyan-400 hover:to-violet-400 disabled:opacity-50 text-zinc-950 text-xs font-bold px-4 py-2 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
          >
            {cursorBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            บันทึกธีมเมาส์
          </button>
          {cursorSaved && <SavedBadge />}
        </div>
      </form>
    </div>
  );
}

export default memo(SiteControls);
