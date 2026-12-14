-- ============================================================
-- WZLIST.TH — Supabase Row Level Security (RLS) สำหรับตาราง servers
-- รันใน Supabase Dashboard > SQL Editor
--
-- หลักการ:
--   - anon (key สาธารณะที่อยู่ในหน้าเว็บ) อ่านข้อมูลได้อย่างเดียว (SELECT)
--   - anon แก้ไข/ลบข้อมูลโดยตรงไม่ได้ (UPDATE / DELETE / INSERT)
--   - การเพิ่มเซิร์ฟเวอร์และโหวต ทำผ่าน Next.js API routes
--     (/api/servers, /api/vote) ที่ใช้ SUPABASE_SERVICE_ROLE_KEY
--     ซึ่ง bypass RLS โดยอัตโนมัติ
-- ============================================================

-- 1) เปิด RLS บนตาราง servers (กันการเข้าถึงทั้งหมดจนกว่าจะมี policy)
alter table public.servers enable row level security;

-- 2) อนุญาตให้ทุกคน (anon + authenticated) อ่านข้อมูลได้
create policy "servers_select_public"
  on public.servers
  for select
  to anon, authenticated
  using (true);

-- 3) จงใจไม่สร้าง policy สำหรับ insert / update / delete
--    สำหรับ role anon — ดังนั้นคำสั่งเขียนจาก client จะถูกปฏิเสธ
--    (ถ้าเคยมี policy เก่าค้างอยู่ ให้ลบทิ้งด้วยคำสั่งด้านล่าง)
--
-- drop policy if exists "servers_insert_anon" on public.servers;
-- drop policy if exists "servers_update_anon" on public.servers;
-- drop policy if exists "servers_delete_anon" on public.servers;

-- 4) (ทางเลือก) จำกัด IP ไม่ให้ลงซ้ำ/แก้ไขผ่าน API
--    ทำที่ API route แล้ว แต่ถ้าต้องการกันระดับ DB เพิ่มเติม
--    สามารถใส่ CHECK constraint เช่น:
--
-- alter table public.servers
--   add constraint servers_votes_non_negative check (votes >= 0);
--
-- ============================================================
-- อย่าลืม: เพิ่ม SUPABASE_SERVICE_ROLE_KEY ใน .env.local
-- (Dashboard > Project Settings > API > service_role key)
-- ห้ามใส่คีย์นี้ในตัวแปร NEXT_PUBLIC_* เด็ดขาด
-- ============================================================
