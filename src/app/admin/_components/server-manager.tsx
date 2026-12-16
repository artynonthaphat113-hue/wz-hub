'use client';

import { memo, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Search,
  Server as ServerIcon,
  Trash2,
} from 'lucide-react';
import {
  emptyServerForm,
  inputCls,
  labelCls,
  type AdminApi,
  type ServerFormState,
  type ServerRow,
  type UploadImage,
} from './types';

interface ServerManagerProps {
  api: AdminApi;
  uploadImage: UploadImage;
  servers: ServerRow[];
  loading: boolean;
  onReload: () => Promise<void>;
  onMessage: (message: string) => void;
}

const FILTERS = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'pinned', label: 'ปักหมุด' },
  { value: 'official', label: 'Official' },
  { value: 'pending', label: 'รอยืนยัน' },
] as const;

type ServerFilter = (typeof FILTERS)[number]['value'];

const LINK_FIELDS = [
  ['facebook_page_url', 'ลิงก์เพจ'],
  ['facebook_group_url', 'ลิงก์กลุ่ม'],
  ['download_url', 'ลิงก์ดาวน์โหลด'],
  ['website_url', 'ลิงก์เว็บไซต์'],
] as const;

function ServerManager({
  api,
  uploadImage,
  servers,
  loading,
  onReload,
  onMessage,
}: ServerManagerProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ServerFilter>('all');
  const [showServerForm, setShowServerForm] = useState(false);
  const [serverForm, setServerForm] = useState<ServerFormState>(emptyServerForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerPreviewError, setBannerPreviewError] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [checkResults, setCheckResults] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<ServerRow | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  function updateForm<K extends keyof ServerFormState>(key: K, value: ServerFormState[K]) {
    setServerForm((prev) => ({ ...prev, [key]: value }));
  }

  function startAdd() {
    setEditingId(null);
    setServerForm(emptyServerForm);
    setBannerPreviewError(false);
    setShowServerForm(true);
    onMessage('');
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
    setBannerPreviewError(false);
    setShowServerForm(true);
    onMessage('');
  }

  async function handleBannerUpload(file: File) {
    setUploadingBanner(true);
    onMessage('');
    const result = await uploadImage(file);
    setUploadingBanner(false);
    if (result.ok && result.url) {
      updateForm('banner_url', result.url);
      setBannerPreviewError(false);
    } else {
      onMessage(result.error || 'อัปโหลดรูปไม่สำเร็จ');
    }
  }

  async function saveServer(e: React.FormEvent) {
    e.preventDefault();
    if (!serverForm.name.trim()) {
      onMessage('กรุณากรอกชื่อเซิร์ฟเวอร์');
      return;
    }
    onMessage('กำลังบันทึกและตรวจลิงก์...');

    const { ok, data } = editingId
      ? await api<{
          error?: string;
          autoCheck?: { linkStatus?: string } | null;
        }>('/api/admin/servers', {
          method: 'PATCH',
          body: JSON.stringify({ id: editingId, ...serverForm }),
        })
      : await api<{
          error?: string;
          autoCheck?: { linkStatus?: string } | null;
        }>('/api/admin/servers', {
          method: 'POST',
          body: JSON.stringify(serverForm),
        });

    if (ok) {
      setShowServerForm(false);
      const check = data?.autoCheck;
      const base = editingId ? 'แก้ไขเซิร์ฟเวอร์แล้ว' : 'เพิ่มเซิร์ฟเวอร์แล้ว';
      const checkMsg =
        check?.linkStatus === 'ok'
          ? ' — ตรวจลิงก์ผ่าน ปรับสถานะเป็น "ตรวจไฟล์แล้ว"'
          : check?.linkStatus === 'warn'
            ? ' — ลิงก์บางส่วนมีปัญหา แต่ยังตั้งเป็น "ตรวจไฟล์แล้ว"'
            : check?.linkStatus === 'fail'
              ? ' — ลิงก์หลักใช้งานไม่ได้ คงสถานะ "รอตรวจสอบ"'
              : '';
      onMessage(`${base}${checkMsg}`);
      await onReload();
    } else {
      onMessage(data?.error || 'บันทึกไม่สำเร็จ');
    }
  }

  async function quickPatch(id: string, fields: Record<string, unknown>) {
    const { ok } = await api('/api/admin/servers', {
      method: 'PATCH',
      body: JSON.stringify({ id, ...fields }),
    });
    if (ok) await onReload();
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
      onMessage('ลบเซิร์ฟเวอร์แล้ว');
      await onReload();
    } else {
      onMessage('ลบไม่สำเร็จ');
    }
  }

  async function checkServerLinks(id: string) {
    setCheckingId(id);
    onMessage('');
    const { ok, data } = await api<{
      linkStatus?: string;
      checkedAt?: string;
      virusTotalConfigured?: boolean;
      error?: string;
    }>('/api/admin/check-server', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
    setCheckingId(null);
    if (ok) {
      const statusLabel =
        data.linkStatus === 'ok'
          ? 'ปกติ'
          : data.linkStatus === 'warn'
            ? 'มีลิงก์เตือน'
            : 'มีลิงก์พัง';
      setCheckResults((prev) => ({
        ...prev,
        [id]: `ตรวจเมื่อ ${new Date(data.checkedAt ?? Date.now()).toLocaleString('th-TH')} — ผล: ${statusLabel}${
          data.virusTotalConfigured ? '' : ' (ยังไม่เชื่อม VirusTotal)'
        }`,
      }));
      onMessage(`ตรวจลิงก์เซิร์ฟเวอร์แล้ว — ผล: ${statusLabel}`);
      void onReload();
    } else {
      onMessage(data?.error || 'ตรวจลิงก์ไม่สำเร็จ');
    }
  }

  return (
    <section
      id="admin-servers"
      className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 scroll-mt-28"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <ServerIcon className="w-4 h-4 text-red-500" /> จัดการเซิร์ฟเวอร์
          <span className="text-[11px] font-normal text-zinc-500">
            ({servers.length} เซิร์ฟ)
          </span>
        </h2>
        <button
          type="button"
          onClick={startAdd}
          className="bg-red-600 hover:bg-red-500 text-white text-sm font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" /> เพิ่มเซิร์ฟ
        </button>
      </div>

      {/* Search + filter */}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="relative flex-1 min-w-44">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อเซิร์ฟ..."
            className={`${inputCls} pl-9`}
          />
        </div>
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              filter === f.value
                ? 'bg-red-600 text-white'
                : 'bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Add/Edit form */}
      {showServerForm && (
        <form
          onSubmit={saveServer}
          className="mb-4 bg-zinc-800/60 border border-zinc-700 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          <div className="sm:col-span-2">
            <label className={labelCls}>ชื่อเซิร์ฟเวอร์ *</label>
            <input
              className={inputCls}
              value={serverForm.name}
              onChange={(e) => updateForm('name', e.target.value)}
              placeholder="เช่น WZ TH: Limited Edition"
            />
          </div>
          <div>
            <label className={labelCls}>แนวเซิร์ฟ (genre)</label>
            <input
              className={inputCls}
              value={serverForm.genre}
              onChange={(e) => updateForm('genre', e.target.value)}
              placeholder="MK / เกราะเหล็ก / ..."
            />
          </div>
          <div>
            <label className={labelCls}>ประเทศ/โซน (เว้นว่าง = ไทย)</label>
            <input
              className={inputCls}
              value={serverForm.country}
              onChange={(e) => updateForm('country', e.target.value)}
              placeholder="เช่น เวียดนาม, ลาว"
            />
          </div>
          <div>
            <label className={labelCls}>สถานะตรวจสอบไฟล์</label>
            <select
              className={inputCls}
              value={serverForm.file_status}
              onChange={(e) =>
                updateForm(
                  'file_status',
                  e.target.value === 'checked' ? 'checked' : 'pending'
                )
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
              onChange={(e) => updateForm('pin_order', Number(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className={labelCls}>จำนวนผู้เล่นออนไลน์ (เช่น 500+, 1,200)</label>
            <input
              className={inputCls}
              value={serverForm.online_players}
              onChange={(e) => updateForm('online_players', e.target.value)}
              placeholder="500+"
            />
          </div>
          <div>
            <label className={labelCls}>จำนวนโหวต (votes)</label>
            <input
              type="number"
              className={inputCls}
              value={serverForm.votes}
              onChange={(e) => updateForm('votes', Number(e.target.value) || 0)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>รายละเอียด</label>
            <input
              className={inputCls}
              value={serverForm.description}
              onChange={(e) => updateForm('description', e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={serverForm.is_online}
                onChange={(e) => updateForm('is_online', e.target.checked)}
                className="accent-emerald-500"
              />
              Online
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={serverForm.is_pinned}
                onChange={(e) => updateForm('is_pinned', e.target.checked)}
                className="accent-red-500"
              />
              ปักหมุด
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={serverForm.is_official}
                onChange={(e) => updateForm('is_official', e.target.checked)}
                className="accent-blue-500"
              />
              Official
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-300 col-span-2 cursor-pointer">
              <input
                type="checkbox"
                checked={serverForm.show_players}
                onChange={(e) => updateForm('show_players', e.target.checked)}
                className="accent-emerald-500"
              />
              แสดงจำนวนผู้เล่นบนหน้าเว็บ
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-300 col-span-2 cursor-pointer">
              <input
                type="checkbox"
                checked={serverForm.is_verified}
                onChange={(e) => updateForm('is_verified', e.target.checked)}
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
                  updateForm('banner_url', e.target.value);
                  setBannerPreviewError(false);
                }}
                placeholder="https://... หรือ /warzth_banner.jpg"
              />
              <label
                className={`shrink-0 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-semibold px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${
                  uploadingBanner ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                {uploadingBanner ? (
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
                    <span className="text-[11px] text-zinc-500">
                      ตัวอย่างรูป — รองรับ .jpg .png .webp (≤5MB)
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
          {LINK_FIELDS.map(([field, label]) => (
            <div key={field}>
              <label className={labelCls}>{label}</label>
              <input
                className={inputCls}
                value={serverForm[field]}
                onChange={(e) => updateForm(field, e.target.value)}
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
                      !['ไทย', 'th', 'thailand'].includes(
                        s.country.trim().toLowerCase()
                      ) && (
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
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {checkResults[s.id]}
                    </div>
                  )}
                </td>
                <td className="py-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => void quickPatch(s.id, { is_online: !s.is_online })}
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
                    type="button"
                    onClick={() =>
                      void quickPatch(s.id, {
                        show_players: !(s.show_players ?? true),
                      })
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
                    type="button"
                    onClick={() => void quickPatch(s.id, { is_pinned: !s.is_pinned })}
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
                    type="button"
                    onClick={() =>
                      void quickPatch(s.id, { is_official: !s.is_official })
                    }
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
                        type="button"
                        onClick={() => void quickPatch(s.id, { is_verified: true })}
                        className="px-2 py-1.5 text-[11px] font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                        title="ยืนยันตัวตนแล้ว / อนุมัติขึ้นหน้าเว็บ"
                      >
                        อนุมัติ
                      </button>
                    )}
                    <button
                      type="button"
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
                      type="button"
                      onClick={() => startEdit(s)}
                      className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer"
                      title="แก้ไข"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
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

      {/* Delete server confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5">
            <h3 className="text-white font-bold mb-1">ลบเซิร์ฟเวอร์?</h3>
            <p className="text-sm text-zinc-400 mb-4">
              ต้องการลบ <span className="text-white font-semibold">{deleteTarget.name}</span>{' '}
              จริงหรือไม่ การกระทำนี้ไม่สามารถย้อนกลับได้
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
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
    </section>
  );
}

export default memo(ServerManager);
