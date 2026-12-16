'use client';

import { memo, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Gift,
  Globe,
  Pin,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Users,
} from 'lucide-react';
import SafeImage from '@/components/SafeImage';
import {
  foreignLabel,
  hasVisiblePlayers,
  isForeignServer,
  isNewServer,
  type Server,
} from '@/lib/site';

export const PinnedServerCard = memo(function PinnedServerCard({
  srv,
  giftCount,
}: {
  srv: Server;
  giftCount: number;
}) {
  return (
    <Link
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
          {isNewServer(srv.created_at) && (
            <span className="bg-emerald-500 text-zinc-950 text-[11px] font-extrabold px-2 py-0.5 rounded">
              NEW
            </span>
          )}
          {isForeignServer(srv.country) && (
            <span className="bg-sky-500 text-zinc-950 text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
              <Globe className="w-3 h-3" /> {foreignLabel(srv.country)}
            </span>
          )}
          {srv.file_status === 'checked' ? (
            <span className="bg-emerald-600/90 text-white text-[11px] font-bold px-2 py-0.5 rounded">
              ตรวจไฟล์แล้ว
            </span>
          ) : (
            <span className="bg-amber-500/90 text-zinc-950 text-[11px] font-bold px-2 py-0.5 rounded">
              รอตรวจสอบ
            </span>
          )}
          <span className="bg-zinc-950/85 text-zinc-200 text-xs px-2 py-0.5 rounded">
            {srv.genre || 'อื่นๆ'}
          </span>
          {giftCount > 0 && (
            <span className="bg-emerald-600 text-white text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
              <Gift className="w-3 h-3" /> มีโค้ดแจก ({giftCount})
            </span>
          )}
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
  );
});

export const ServerListRow = memo(function ServerListRow({
  srv,
  index,
  giftCount,
}: {
  srv: Server;
  index: number;
  giftCount: number;
}) {
  return (
    <Link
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
            {isNewServer(srv.created_at) && (
              <span className="bg-emerald-500 text-zinc-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                NEW
              </span>
            )}
            {isForeignServer(srv.country) && (
              <span className="bg-sky-500/90 text-zinc-950 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
                <Globe className="w-2.5 h-2.5" /> {foreignLabel(srv.country)}
              </span>
            )}
            {srv.file_status === 'checked' ? (
              <span className="bg-emerald-600/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                ตรวจไฟล์แล้ว
              </span>
            ) : (
              <span className="bg-amber-500/80 text-zinc-950 text-[10px] font-bold px-1.5 py-0.5 rounded">
                รอตรวจสอบ
              </span>
            )}
            {giftCount > 0 && (
              <span className="bg-emerald-600/90 text-white text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1">
                <Gift className="w-3 h-3" /> มีโค้ดแจก ({giftCount})
              </span>
            )}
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
  );
});

export const ScrollRow = memo(function ScrollRow({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * 620, behavior: 'smooth' });

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Pin className="w-4 h-4 text-red-500" /> {title}
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scroll(-1)}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
            title="เลื่อนซ้าย"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
            title="เลื่อนขวา"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="flex gap-3 overflow-x-auto pb-2"
        style={{ scrollbarWidth: 'thin' }}
      >
        {children}
      </div>
    </section>
  );
});

export const RowCard = memo(function RowCard({
  srv,
  giftCount,
}: {
  srv: Server;
  giftCount: number;
}) {
  return (
    <Link
      href={`/server/${srv.id}`}
      className="group block w-60 shrink-0 bg-zinc-900/95 border border-zinc-800 hover:border-red-500/60 rounded-xl overflow-hidden transition"
    >
      <div className="relative h-32 w-full bg-zinc-800 overflow-hidden">
        <SafeImage
          src={srv.banner_url || '/warzth_banner.jpg'}
          alt={srv.name}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />
        <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
          {isNewServer(srv.created_at) && (
            <span className="bg-emerald-500 text-zinc-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
              NEW
            </span>
          )}
          {isForeignServer(srv.country) && (
            <span className="bg-sky-500 text-zinc-950 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
              <Globe className="w-2.5 h-2.5" /> {foreignLabel(srv.country)}
            </span>
          )}
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1 bg-zinc-950/85 px-2 py-0.5 rounded-full text-[10px]">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              srv.is_online ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'
            }`}
          />
          <span className={srv.is_online ? 'text-emerald-400' : 'text-red-400'}>
            {srv.is_online ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>
      <div className="p-3">
        <h3 className="font-bold text-white text-sm truncate">{srv.name}</h3>
        <p className="text-zinc-500 text-[11px] truncate mt-0.5">{srv.genre || 'อื่นๆ'}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-zinc-400">
          {hasVisiblePlayers(srv) && (
            <span className="flex items-center gap-1">
              <Users className="w-3 h-3 text-emerald-400" />
              {String(srv.online_players)}
            </span>
          )}
          <span className="flex items-center gap-1">
            <ThumbsUp className="w-3 h-3 text-red-400" />
            {(srv.votes ?? 0).toLocaleString()}
          </span>
          {giftCount > 0 && (
            <span className="flex items-center gap-1 text-emerald-400 font-semibold">
              <Gift className="w-3 h-3" /> {giftCount} โค้ด
            </span>
          )}
          <span
            className={`flex items-center gap-1 font-semibold ${
              srv.file_status === 'checked' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            {srv.file_status === 'checked' ? 'ตรวจแล้ว' : 'รอตรวจ'}
          </span>
        </div>
      </div>
    </Link>
  );
});
