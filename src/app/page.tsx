'use client';

import React, { useEffect, useState } from 'react';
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
  banner_url?: string | null;
  download_url?: string | null;
  website_url?: string | null;
  facebook_page_url?: string | null;
  facebook_group_url?: string | null;
}

const GENRES = ['ทั้งหมด', 'MK', 'เกราะเหล็ก', 'อาฟเตอร์ไลฟ์', 'แฟนตาซี', 'อื่นๆ'];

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
  const [wantPin, setWantPin] = useState(false);

  useEffect(() => {
    void fetchServers();
  }, []);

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
        setServers(Array.isArray(data) ? data : []);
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
        setWantPin(false);
        setShowPromoteModal(false);
        await fetchServers();
      }
    } catch {
      setFormMsg('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredServers = servers.filter((srv) => {
    const matchGenre = selectedGenre === 'ทั้งหมด' || srv.genre === selectedGenre;
    const matchName = (srv.name ?? '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchGenre && matchName;
  });

  const pinnedServers = filteredServers.filter((s) => Boolean(s.is_pinned));
  const regularServers = filteredServers.filter((s) => !s.is_pinned);
  // ยอดโหวตรวมทั้งเว็บ คำนวณจาก votes จริงทุกเซิร์ฟเวอร์ในฐานข้อมูล
  const totalVotes = servers.reduce((sum, s) => sum + (Number(s.votes) || 0), 0);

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
                setShowPromoteModal(true);
              }}
              className="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition whitespace-nowrap cursor-pointer"
            >
              + ลงเซิร์ฟ / ปักหมุด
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
                          <span className="bg-zinc-950/85 text-zinc-200 text-xs px-2 py-0.5 rounded">
                            {srv.genre || 'อื่นๆ'}
                          </span>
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
                  ยังไม่มีเซิร์ฟเวอร์แสดงในหมวดนี้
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
      </footer>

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

            <h3 className="text-lg font-bold text-white mb-1">ลงเซิร์ฟ / ขอปักหมุด</h3>
            <p className="text-xs text-zinc-400 mb-4">
              กรอกข้อมูลเซิร์ฟและลิงก์รูปหน้าปกได้เลย ถ้าอยากปักหมุดอยู่บนสุดให้ทักเพจต่อหลังลงเสร็จ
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

              <label className="flex items-center gap-2 text-xs text-red-300 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wantPin}
                  onChange={(e) => setWantPin(e.target.checked)}
                  className="rounded accent-red-500"
                />
                สนใจซื้อแพ็กเกจปักหมุดให้อยู่โซนบนสุด (กดลงเซิร์ฟแล้วไปทักเพจต่อ)
              </label>

              {formMsg && <p className="text-xs text-red-400">{formMsg}</p>}

              <div className="flex items-center justify-between gap-3 pt-2">
                <a
                  href={MESSENGER_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-sky-400 hover:underline"
                >
                  ทักเพจซื้อปักหมุด →
                </a>

                <div className="flex items-center gap-2">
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
                    {submitting ? 'กำลังลง...' : 'ลงเซิร์ฟเลย'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
