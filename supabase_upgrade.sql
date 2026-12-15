-- ============================================================
-- WZLIST.TH — ระบบรอยืนยันตัวตน + Supabase Storage bucket banners
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) servers: สถานะยืนยันตัวตน + รหัสอ้างอิงคำขอ
--    default true เพื่อให้เซิร์ฟเวอร์เดิมทั้งหมดยังแสดงผลตามปกติ
--    เซิร์ฟใหม่ที่ส่งจากหน้าเว็บจะถูก API ตั้งเป็น false (รอแอดมินอนุมัติ)
alter table public.servers
  add column if not exists is_verified boolean not null default true;

alter table public.servers
  add column if not exists request_ref text;

-- 2) Storage bucket สำหรับรูปแบนเนอร์ (public read)
insert into storage.buckets (id, name, public)
values ('banners', 'banners', true)
on conflict (id) do nothing;

-- 3) รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
