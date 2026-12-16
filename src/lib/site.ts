export const PAGE_URL = 'https://www.facebook.com/profile.php?id=61597730903886';
export const MESSENGER_URL = 'https://m.me/61597730903886';

export const GENRES = ['ทั้งหมด', 'MK', 'เกราะเหล็ก', 'อาฟเตอร์ไลฟ์', 'แฟนตาซี', 'อื่นๆ'];
// หมวดหลัก — แท็บ "อื่นๆ" จะแสดงทุกเซิร์ฟ์ที่ genre ไม่ตรงกับหมวดเหล่านี้
export const MAIN_GENRES = GENRES.filter((g) => g !== 'ทั้งหมด' && g !== 'อื่นๆ');

export interface Server {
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
  is_verified?: boolean;
  request_ref?: string | null;
  created_at?: string | null;
  country?: string | null;
  file_status?: string | null;
  banner_url?: string | null;
  download_url?: string | null;
  website_url?: string | null;
  facebook_page_url?: string | null;
  facebook_group_url?: string | null;
}

export function normGenre(g?: string | null) {
  return (g ?? '').trim().toLowerCase();
}

export const MAIN_GENRES_NORM = MAIN_GENRES.map(normGenre);

// เซิร์ฟเวอร์ "ใหม่" = สร้างภายใน 7 วันล่าสุด
const NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export function isNewServer(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  return Number.isFinite(t) && Date.now() - t < NEW_WINDOW_MS && Date.now() - t >= 0;
}

// เซิร์ฟต่างประเทศ = มี country และไม่ใช่ค่าไทย
const THAI_COUNTRY_VALUES = new Set(['', 'ไทย', 'th', 'thailand', 'country']);
export function isForeignServer(country?: string | null): boolean {
  const c = (country ?? '').trim().toLowerCase();
  return c !== '' && !THAI_COUNTRY_VALUES.has(c);
}

export function foreignLabel(country?: string | null): string {
  return (country ?? '').trim() || 'ต่างประเทศ';
}

// แสดงจำนวนผู้เล่นเฉพาะเมื่อเปิด show_players และค่าไม่ว่าง/ไม่ใช่ "0"
export function hasVisiblePlayers(srv: {
  show_players?: boolean;
  online_players?: string | number | null;
}): boolean {
  if (srv.show_players === false) return false;
  const v = String(srv.online_players ?? '').trim();
  return v !== '' && v !== '0';
}
