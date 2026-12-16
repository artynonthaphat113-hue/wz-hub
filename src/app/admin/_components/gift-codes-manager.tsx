'use client';

import { memo, useMemo, useState } from 'react';
import { Check, Copy, Gift, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import {
  inputCls,
  labelCls,
  type AdminApi,
  type GiftCode,
  type ServerRow,
} from './types';

interface GiftCodesManagerProps {
  api: AdminApi;
  servers: ServerRow[];
  codes: GiftCode[];
  onReload: () => Promise<void>;
  onMessage: (message: string) => void;
}

function GiftCodesManager({
  api,
  servers,
  codes,
  onReload,
  onMessage,
}: GiftCodesManagerProps) {
  const [giftServerId, setGiftServerId] = useState('');
  const [giftCodesInput, setGiftCodesInput] = useState('');
  const [giftDesc, setGiftDesc] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteCodeTarget, setDeleteCodeTarget] = useState<GiftCode | null>(null);
  const [codeSearch, setCodeSearch] = useState('');
  const [codeServerFilter, setCodeServerFilter] = useState('');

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

  async function addGiftCodes(e: React.FormEvent) {
    e.preventDefault();
    if (!giftServerId || !giftCodesInput.trim()) {
      onMessage('กรุณาเลือกเซิร์ฟเวอร์และกรอกโค้ด');
      return;
    }
    setGiftBusy(true);
    onMessage('');
    const { ok, data } = await api<{ count?: number; error?: string }>(
      '/api/admin/gift-codes',
      {
        method: 'POST',
        body: JSON.stringify({
          server_id: giftServerId,
          codes: giftCodesInput,
          description: giftDesc,
        }),
      }
    );
    setGiftBusy(false);
    if (ok) {
      setGiftCodesInput('');
      setGiftDesc('');
      onMessage(`เพิ่มโค้ดแล้ว ${data?.count ?? ''} รายการ`);
      await onReload();
    } else {
      onMessage(data?.error || 'เพิ่มโค้ดไม่สำเร็จ');
    }
  }

  async function copyCode(code: string, id: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // clipboard อาจถูกปฏิเสธ
    }
  }

  async function confirmDeleteCode() {
    if (!deleteCodeTarget) return;
    const { ok } = await api('/api/admin/gift-codes', {
      method: 'DELETE',
      body: JSON.stringify({ id: deleteCodeTarget.id }),
    });
    setDeleteCodeTarget(null);
    if (ok) {
      onMessage('ลบโค้ดแล้ว');
      await onReload();
    } else {
      onMessage('ลบโค้ดไม่สำเร็จ');
    }
  }

  return (
    <section
      id="admin-gift-codes"
      className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 scroll-mt-28"
    >
      <h2 className="text-base font-bold text-white flex items-center gap-2 mb-3">
        <Gift className="w-4 h-4 text-emerald-400" /> จัดการ Gift Codes
        <span className="text-[11px] font-normal text-zinc-500">({codes.length} โค้ด)</span>
      </h2>

      <form
        onSubmit={addGiftCodes}
        className="mb-4 bg-zinc-800/60 border border-zinc-700 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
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
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="relative flex-1 min-w-44">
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
          className={`${inputCls} w-auto min-w-40`}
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
      <div className="space-y-3">
        {groupedCodes.map(([serverId, group]) => (
          <div
            key={serverId}
            className="bg-zinc-800/40 border border-zinc-800 rounded-xl overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-zinc-800/70 border-b border-zinc-800">
              <div className="flex items-center gap-2 flex-wrap">
                <Gift className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-white text-sm">{group.name}</span>
                <span className="text-[11px] text-zinc-500">
                  {group.items.length} โค้ด · ถูกรับแล้ว{' '}
                  {group.totalClaims.toLocaleString()} ครั้ง
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[520px]">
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
                    <tr
                      key={c.id}
                      className="border-b border-zinc-800/40 last:border-0 hover:bg-zinc-800/30"
                    >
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
                            type="button"
                            onClick={() =>
                              void copyCode(c.code ?? c.code_string ?? '', c.id)
                            }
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
                            type="button"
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
                type="button"
                onClick={() => setDeleteCodeTarget(null)}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteCode()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold cursor-pointer"
              >
                ลบเลย
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default memo(GiftCodesManager);
