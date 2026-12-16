export const CURSOR_THEMES = ['default', 'bolt-cyan', 'bolt-violet'] as const;
export type CursorTheme = (typeof CURSOR_THEMES)[number];

export const CURSOR_STORAGE_KEY = 'wz_cursor_theme';
export const CURSOR_THEME_EVENT = 'wz:cursor-theme';

export const CURSOR_THEME_OPTIONS: {
  value: CursorTheme;
  label: string;
  description: string;
  preview: string | null;
}[] = [
  {
    value: 'default',
    label: 'ค่าเริ่มต้น',
    description: 'ลูกศรมาตรฐานของเบราว์เซอร์',
    preview: null,
  },
  {
    value: 'bolt-cyan',
    label: 'Electric Cyan Bolt',
    description: 'สายฟ้าไฟฟ้าโทนฟ้าไซเบอร์',
    preview: '/cursors/bolt-cyan.png',
  },
  {
    value: 'bolt-violet',
    label: 'Violet Bolt',
    description: 'สายฟ้าไฟฟ้าโทนม่วงนีออน',
    preview: '/cursors/bolt-violet.png',
  },
];

export function normalizeCursorTheme(value: unknown): CursorTheme {
  return typeof value === 'string' && (CURSOR_THEMES as readonly string[]).includes(value)
    ? (value as CursorTheme)
    : 'default';
}

export function supportsCustomCursor(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

const preloaded = new Set<string>();

function preloadCursorImages(theme: Exclude<CursorTheme, 'default'>) {
  if (typeof window === 'undefined') return;
  for (const suffix of ['', '-pointer']) {
    const src = `/cursors/${theme}${suffix}.png`;
    if (preloaded.has(src)) continue;
    preloaded.add(src);
    const img = new Image();
    img.src = src;
  }
}

// ใช้กับ document.documentElement โดยตรง — ไม่เก็บ state ใน React จึงไม่ทำให้หน้าเว็บ re-render
export function applyCursorTheme(theme: CursorTheme) {
  if (typeof document === 'undefined') return;
  if (theme === 'default' || !supportsCustomCursor()) {
    delete document.documentElement.dataset.cursor;
    return;
  }
  preloadCursorImages(theme);
  document.documentElement.dataset.cursor = theme;
}

export function cacheCursorTheme(theme: CursorTheme) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURSOR_STORAGE_KEY, theme);
  } catch {
    // localStorage อาจถูกปิด — ยังใช้งานได้ตามปกติ
  }
}

// อัปเดตหน้าอื่นที่เปิดอยู่ทันที (storage event ข้ามแท็บ) + หน้าแอดมินปัจจุบัน
export function broadcastCursorTheme(theme: CursorTheme) {
  const normalized = normalizeCursorTheme(theme);
  cacheCursorTheme(normalized);
  applyCursorTheme(normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<CursorTheme>(CURSOR_THEME_EVENT, { detail: normalized }));
  }
}

export const CURSOR_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${CURSOR_STORAGE_KEY}');if(t!=='bolt-cyan'&&t!=='bolt-violet')return;if(!window.matchMedia||!window.matchMedia('(hover: hover) and (pointer: fine)').matches)return;document.documentElement.dataset.cursor=t;}catch(e){}})();`;
