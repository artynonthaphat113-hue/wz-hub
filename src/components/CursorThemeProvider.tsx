'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import {
  CURSOR_STORAGE_KEY,
  CURSOR_THEME_EVENT,
  applyCursorTheme,
  cacheCursorTheme,
  normalizeCursorTheme,
} from '@/lib/cursor-theme';

// ซิงก์ธีมเมาส์จากฐานข้อมูล + อัปเดตข้ามแท็บทันทีเมื่อแอดมินบันทึก (ไม่เก็บ state จึงไม่ re-render)
export default function CursorThemeProvider() {
  useEffect(() => {
    let cancelled = false;

    const apply = (value: unknown) => {
      if (!cancelled) applyCursorTheme(normalizeCursorTheme(value));
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === CURSOR_STORAGE_KEY) apply(e.newValue);
    };
    const onThemeEvent = (e: Event) => apply((e as CustomEvent).detail);

    // ใช้ค่าแคชก่อนเพื่อให้ตรงกับ inline boot script
    try {
      apply(window.localStorage.getItem(CURSOR_STORAGE_KEY));
    } catch {
      // ignore
    }

    window.addEventListener('storage', onStorage);
    window.addEventListener(CURSOR_THEME_EVENT, onThemeEvent);

    void supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'cursor_theme')
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        const theme = normalizeCursorTheme((data as { value?: string } | null)?.value);
        applyCursorTheme(theme);
        cacheCursorTheme(theme);
      });

    return () => {
      cancelled = true;
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CURSOR_THEME_EVENT, onThemeEvent);
    };
  }, []);

  return null;
}
