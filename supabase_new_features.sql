-- ============================================================
-- WZLIST.TH — site_settings (ตั้งค่า teaser "เซิร์ฟใหม่กำลังจะลง")
-- + รับประกันคอลัมน์วันที่ของ servers
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) ตารางตั้งค่าระบบ (key-value)
create table if not exists public.site_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

-- ทุกคนอ่านค่า settings ได้ (ใช้แสดง teaser หน้าเว็บ)
drop policy if exists "site_settings_select_public" on public.site_settings;
create policy "site_settings_select_public"
  on public.site_settings for select
  to anon, authenticated
  using (true);

-- (ไม่มี policy insert/update/delete สำหรับ anon — เขียนผ่าน /api/admin/settings เท่านั้น)

-- 2) ค่าเริ่มต้นของ teaser
insert into public.site_settings (key, value) values
  ('upcoming_enabled', '0'),
  ('upcoming_count', '2'),
  ('upcoming_genres', 'เกราะเหล็ก, MK'),
  ('upcoming_message', ''),
  ('cursor_theme', 'default')
on conflict (key) do nothing;

-- 3) รับประกันคอลัมน์วันที่ใน servers (มีอยู่แล้วก็ไม่เป็นไร)
alter table public.servers
  add column if not exists created_at timestamptz not null default now();

-- 4) รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
