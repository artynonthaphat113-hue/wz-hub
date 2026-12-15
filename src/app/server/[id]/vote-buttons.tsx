'use client';

import { useEffect, useState } from 'react';
import {
  ThumbsUp,
  Download,
  KeyRound,
  Copy,
  Check,
  Users,
  MessageCircle,
  ExternalLink,
  Globe,
} from 'lucide-react';

const VOTE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 ชั่วโมงต่อ 1 เซิร์ฟเวอร์ต่อเครื่อง

const linkBtn =
  'flex items-center justify-center gap-2 border border-zinc-700/80 bg-zinc-800/70 hover:bg-zinc-800 text-zinc-200 hover:text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition hover:border-red-500/60 hover:shadow-[0_0_18px_rgba(239,68,68,0.25)]';

export interface GiftCodeItem {
  id: string;
  code: string;
  description?: string | null;
}

export function VoteButtons({
  serverId,
  initialVotes,
  code,
  giftCodes = [],
  downloadUrl,
  pageUrl,
  groupUrl,
  websiteUrl,
}: {
  serverId: string;
  initialVotes: number;
  code: string | null;
  giftCodes?: GiftCodeItem[];
  downloadUrl: string | null;
  pageUrl: string | null;
  groupUrl: string | null;
  websiteUrl?: string | null;
}) {
  const [votes, setVotes] = useState(initialVotes);
  const [voted, setVoted] = useState(false);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [voteNotice, setVoteNotice] = useState('');
  const [showCodePanel, setShowCodePanel] = useState(false);
  const [clickedGroup, setClickedGroup] = useState(false);
  const [unlockedCode, setUnlockedCode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const voteStorageKey = `wzlist_voted_${serverId}`;
  const groupStorageKey = `wzlist_joined_group_${serverId}`;

  useEffect(() => {
    // defer ออกจาก effect body เพื่อเลี่ยง cascading render (react-hooks/set-state-in-effect)
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem(voteStorageKey);
        if (saved) {
          const timestamp = Number(saved);
          if (Number.isFinite(timestamp) && Date.now() - timestamp < VOTE_COOLDOWN_MS) {
            setVoted(true);
            setVoteNotice('คุณโหวตเซิร์ฟเวอร์นี้ไปแล้ว (โหวตใหม่ได้ทุก 24 ชม.)');
          } else {
            localStorage.removeItem(voteStorageKey);
          }
        }
      } catch {
        // localStorage ไม่พร้อมใช้งาน
      }

      try {
        if (localStorage.getItem(groupStorageKey) === '1') {
          setClickedGroup(true);
          setUnlockedCode(true);
        }
      } catch {
        // localStorage ไม่พร้อมใช้งาน
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [voteStorageKey, groupStorageKey]);

  function openGroupTab() {
    if (!groupUrl) return;
    window.open(groupUrl, '_blank', 'noopener,noreferrer');
    setClickedGroup(true);
    setShowCodePanel(true);
  }

  function handleClaimCodeClick() {
    if (unlockedCode) {
      setShowCodePanel((prev) => !prev);
      return;
    }

    setShowCodePanel(true);
    if (groupUrl) {
      openGroupTab();
    }
  }

  function handleConfirmJoinedGroup() {
    setClickedGroup(true);
    setUnlockedCode(true);
    try {
      localStorage.setItem(groupStorageKey, '1');
    } catch {
      // localStorage ไม่พร้อมใช้งาน
    }
  }

  async function handleVote() {
    if (voted || submittingVote) return;

    try {
      const saved = localStorage.getItem(voteStorageKey);
      if (saved && Date.now() - Number(saved) < VOTE_COOLDOWN_MS) {
        setVoted(true);
        setVoteNotice('คุณโหวตเซิร์ฟเวอร์นี้ไปแล้ว (โหวตใหม่ได้ทุก 24 ชม.)');
        return;
      }
    } catch {
      // ข้ามถ้าอ่าน localStorage ไม่ได้
    }

    setSubmittingVote(true);
    setVoteNotice('');

    const prevVotes = votes;
    const nextVotes = prevVotes + 1;
    setVotes(nextVotes);

    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serverId }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setVotes(prevVotes);
        setVoteNotice(data?.error || 'โหวตไม่สำเร็จ ลองใหม่อีกครั้ง');
        if (res.status === 429) setVoted(true);
      } else {
        setVoted(true);
        setVoteNotice('ขอบคุณที่ช่วยโหวตเซิร์ฟเวอร์นี้');
        try {
          localStorage.setItem(voteStorageKey, String(Date.now()));
        } catch {
          // localStorage ไม่พร้อมใช้งาน
        }
      }
    } catch {
      setVotes(prevVotes);
      setVoteNotice('โหวตไม่สำเร็จ ลองใหม่อีกครั้ง');
    }

    setSubmittingVote(false);
  }

  async function handleCopy(text: string, id: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // clipboard ไม่พร้อมใช้งาน
    }
  }

  // กดรับ/คัดลอก gift code → นับ claim_count +1 ฝั่ง server (fire-and-forget)
  function handleCopyGiftCode(g: GiftCodeItem) {
    void handleCopy(g.code, g.id);
    void fetch('/api/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: g.id }),
    }).catch(() => {
      // ไม่ต้องแจ้ง error — การนับสถิติไม่กระทบผู้ใช้
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {/* โหวตเซิร์ฟนี้ */}
        <button
          onClick={handleVote}
          disabled={voted || submittingVote}
          className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 disabled:bg-zinc-700 disabled:text-zinc-400 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition hover:shadow-[0_0_22px_rgba(239,68,68,0.45)] cursor-pointer"
        >
          <ThumbsUp className="w-4 h-4" />
          {voted ? 'โหวตแล้ว' : submittingVote ? 'กำลังโหวต...' : 'โหวตเซิร์ฟนี้'}
        </button>

        {/* ดาวน์โหลดเกม */}
        {downloadUrl ? (
          <a href={downloadUrl} target="_blank" rel="noreferrer" className={linkBtn}>
            <Download className="w-4 h-4 text-orange-400" />
            ดาวน์โหลดเกม
          </a>
        ) : (
          <span className={`${linkBtn} opacity-50 cursor-not-allowed`}>
            <Download className="w-4 h-4 text-zinc-500" />
            ดาวน์โหลดเกม
          </span>
        )}

        {/* รับโค้ด -> เด้งเปิดกลุ่ม -> กลับมารับโค้ด */}
        <button
          onClick={handleClaimCodeClick}
          className={`${linkBtn} cursor-pointer ${showCodePanel ? 'border-red-500/60 text-white' : ''}`}
        >
          <KeyRound className="w-4 h-4 text-amber-400" />
          {unlockedCode ? (showCodePanel ? 'ซ่อนโค้ด' : 'ดูโค้ด') : 'รับโค้ด'}
        </button>

        {/* เพจเซิร์ฟ */}
        {pageUrl ? (
          <a href={pageUrl} target="_blank" rel="noreferrer" className={linkBtn}>
            <MessageCircle className="w-4 h-4 text-sky-400" />
            เพจเซิร์ฟ
          </a>
        ) : (
          <span className={`${linkBtn} opacity-50 cursor-not-allowed`}>
            <MessageCircle className="w-4 h-4 text-zinc-500" />
            เพจเซิร์ฟ
          </span>
        )}

        {/* กลุ่มเซิร์ฟ */}
        {groupUrl ? (
          <a
            href={groupUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              setClickedGroup(true);
              setShowCodePanel(true);
            }}
            className={linkBtn}
          >
            <Users className="w-4 h-4 text-emerald-400" />
            กลุ่มเซิร์ฟ
          </a>
        ) : (
          <span className={`${linkBtn} opacity-50 cursor-not-allowed`}>
            <Users className="w-4 h-4 text-zinc-500" />
            กลุ่มเซิร์ฟ
          </span>
        )}

        {/* เว็บไซต์เซิร์ฟเวอร์ — แสดงเฉพาะเมื่อมีลิงก์ */}
        {websiteUrl && (
          <a href={websiteUrl} target="_blank" rel="noreferrer" className={linkBtn}>
            <Globe className="w-4 h-4 text-violet-400" />
            เว็บไซต์
          </a>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>โหวตแล้ว {votes.toLocaleString()} โหวต</span>
        {voteNotice && <span className="text-zinc-400">{voteNotice}</span>}
      </div>

      {showCodePanel && (
        <div className="bg-zinc-800/80 border border-red-500/30 rounded-xl p-4 text-sm space-y-3">
          {!unlockedCode ? (
            <>
              {groupUrl ? (
                <>
                  <p className="text-zinc-200">
                    {clickedGroup
                      ? 'ระบบเปิดหน้ากลุ่มให้แล้ว หากยังไม่ได้กดเข้ากลุ่มให้กดเข้ากลุ่มก่อน แล้วกดปุ่มด้านล่างเพื่อกลับมารับโค้ด'
                      : 'กดรับโค้ดเพื่อเปิดหน้ากลุ่มเซิร์ฟเวอร์ก่อน หากเข้ากลุ่มแล้วให้กดปุ่มด้านล่างเพื่อรับโค้ด'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={openGroupTab}
                      className="inline-flex items-center gap-1.5 bg-zinc-700 hover:bg-zinc-600 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                      ไปที่หน้ากลุ่มเซิร์ฟ
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmJoinedGroup}
                      className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      เข้ากลุ่มแล้ว / รับโค้ด
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-zinc-400">
                  เซิร์ฟเวอร์นี้ยังไม่ได้ตั้งค่าลิงก์กลุ่มสำหรับรับโค้ด
                </p>
              )}
            </>
          ) : giftCodes.length > 0 ? (
            <div className="space-y-2">
              {giftCodes.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/70 border border-zinc-700 rounded-lg px-3 py-2"
                >
                  <div className="min-w-0">
                    <code className="text-emerald-300 font-mono tracking-wider">{g.code}</code>
                    {g.description && (
                      <span className="text-[11px] text-zinc-500 ml-2">{g.description}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyGiftCode(g)}
                    className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedId === g.id ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === g.id ? 'คัดลอกแล้ว' : 'คัดลอก'}
                  </button>
                </div>
              ))}
            </div>
          ) : code ? (
            <div className="flex flex-wrap items-center gap-3">
              <code className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-emerald-300 font-mono tracking-wider">
                {code}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(code, 'server-code')}
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'server-code' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === 'server-code' ? 'คัดลอกแล้ว' : 'คัดลอก'}
              </button>
            </div>
          ) : (
            <p className="text-zinc-400">
              ยืนยันการเข้ากลุ่มแล้ว แต่เซิร์ฟเวอร์นี้ยังไม่มีโค้ดแจกในระบบตอนนี้
            </p>
          )}
        </div>
      )}
    </div>
  );
}
