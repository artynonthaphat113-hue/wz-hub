'use client';

import { useState } from 'react';
import { Flag, X, Loader2 } from 'lucide-react';

const REASONS = [
  { value: 'found_suspicious_file', label: 'พบไฟล์ต้องสงสัย/ไวรัส' },
  { value: 'broken_download_link', label: 'ลิงก์ดาวน์โหลดเสีย' },
  { value: 'incorrect_info', label: 'ข้อมูลไม่ถูกต้อง' },
  { value: 'other', label: 'อื่นๆ' },
];

export function ReportButton({ serverId }: { serverId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);

  function reset() {
    setReason('');
    setDetail('');
    setMsg('');
    setDone(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason || busy) return;
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ server_id: serverId, reason, detail }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDone(true);
      } else {
        setMsg(data?.error || 'ส่งรายงานไม่สำเร็จ ลองใหม่อีกครั้ง');
      }
    } catch {
      setMsg('ส่งรายงานไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-red-400 border border-zinc-800 hover:border-red-500/50 rounded-lg px-3 py-1.5 transition cursor-pointer"
      >
        <Flag className="w-3.5 h-3.5" />
        แจ้งไฟล์ต้องสงสัย / ลิงก์เสีย
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 relative">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-zinc-500 hover:text-white absolute top-4 right-4 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {done ? (
              <div className="text-center py-4 space-y-3">
                <div className="text-emerald-400 font-bold">ส่งรายงานเรียบร้อยแล้ว</div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  ขอบคุณที่ช่วยกันเฝ้าระวัง ทีมงานจะตรวจสอบและดำเนินการกับเซิร์ฟเวอร์นี้โดยเร็ว
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
                >
                  ปิด
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <h3 className="text-white font-bold">แจ้งปัญหาเซิร์ฟเวอร์</h3>

                <div className="space-y-1.5">
                  {REASONS.map((r) => (
                    <label
                      key={r.value}
                      className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg border cursor-pointer transition ${
                        reason === r.value
                          ? 'border-red-500/60 bg-red-500/10 text-white'
                          : 'border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={r.value}
                        checked={reason === r.value}
                        onChange={() => setReason(r.value)}
                        className="accent-red-500"
                      />
                      {r.label}
                    </label>
                  ))}
                </div>

                <textarea
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ) เช่น ชื่อไฟล์/ลิงก์ที่น่าสงสัย..."
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-500"
                />

                {msg && <p className="text-xs text-red-400">{msg}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={!reason || busy}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    ส่งรายงาน
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
