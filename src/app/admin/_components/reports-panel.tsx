'use client';

import { memo } from 'react';
import { Flag, Trash2 } from 'lucide-react';
import type { AdminApi, ServerReport } from './types';

interface ReportsPanelProps {
  api: AdminApi;
  reports: ServerReport[];
  onDeleted: (id: string) => void;
}

function ReportsPanel({ api, reports, onDeleted }: ReportsPanelProps) {
  async function deleteReport(id: string) {
    const { ok } = await api('/api/admin/reports', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
    if (ok) onDeleted(id);
  }

  return (
    <section
      id="admin-reports"
      className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 scroll-mt-28"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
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
            className="bg-zinc-800/50 border border-zinc-800 rounded-lg px-3 py-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-white text-xs break-words">
                    {r.servers?.name ?? 'ไม่ทราบเซิร์ฟเวอร์'}
                  </span>
                  <span className="bg-red-500/15 text-red-400 border border-red-500/40 text-[10px] font-bold px-1.5 py-0.5 rounded">
                    {r.reason}
                  </span>
                </div>
                {r.detail && (
                  <p className="text-[11px] text-zinc-400 mt-1 whitespace-pre-line break-words">
                    {r.detail}
                  </p>
                )}
                <p className="text-[10px] text-zinc-500 mt-1">
                  {r.created_at ? new Date(r.created_at).toLocaleString('th-TH') : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void deleteReport(r.id)}
                className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded-lg transition cursor-pointer shrink-0"
                title="ลบรายงาน (ตรวจสอบแล้ว)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
        {reports.length === 0 && (
          <div className="text-center text-zinc-500 text-xs py-5">
            ยังไม่มีรายงานปัญหา
          </div>
        )}
      </div>
    </section>
  );
}

export default memo(ReportsPanel);
