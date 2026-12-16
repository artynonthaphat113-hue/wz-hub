'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { GENRES, MESSENGER_URL } from '@/lib/site';

interface SubmitResult {
  name: string;
  genre: string;
  requestRef: string;
}

// ฟอร์มลงเซิร์ฟแยกเป็นคอมโพเนนต์ของตัวเอง — พิมพ์ในฟอร์มจะไม่ re-render รายการเซิร์ฟบนหน้าแรก
export default function PromoteModal({ onClose }: { onClose: () => void }) {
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
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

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

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6 relative">
        <button
          type="button"
          onClick={onClose}
          className="text-zinc-400 hover:text-white absolute top-4 right-4 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {submitResult ? (
          <div className="space-y-4">
            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4">
              <h3 className="text-base font-bold text-emerald-300 mb-1">
                ส่งคำขอลงเซิร์ฟเวอร์สำเร็จ!
              </h3>
              <p className="text-xs text-zinc-300 leading-relaxed">
                ระบบบันทึกคำขอของคุณไว้แล้ว ขั้นตอนถัดไปคือ
                <strong className="text-white">ยืนยันตัวตนกับเพจ</strong>{' '}
                เพื่อให้แอดมินตรวจสอบและอนุมัติเผยแพร่บนหน้าเว็บ
              </p>
            </div>

            <div className="bg-zinc-800/70 border border-zinc-700 rounded-xl p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">ชื่อเซิร์ฟเวอร์</span>
                <span className="text-white font-semibold text-right">
                  {submitResult.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">หมวดหมู่</span>
                <span className="text-white">{submitResult.genre}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">รหัสอ้างอิงคำขอ</span>
                <span className="text-red-400 font-mono font-bold">
                  {submitResult.requestRef || '-'}
                </span>
              </div>
            </div>

            <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-3.5 text-xs text-amber-200 leading-relaxed">
              <strong>หมายเหตุ:</strong> หลังส่งแล้ว
              <strong>ไม่สามารถแก้ไขข้อมูลเองผ่านหน้าเว็บได้</strong>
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
              onClick={onClose}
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
                <label className="block text-zinc-300 mb-1">
                  ประเทศ/โซนเซิร์ฟเวอร์ (เว้นว่าง = ไทย)
                </label>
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
                  onClick={onClose}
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
  );
}
