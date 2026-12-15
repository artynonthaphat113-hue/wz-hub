-- ============================================================
-- WZLIST.TH — servers.country (เซิร์ฟต่างประเทศ) + servers.file_status
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) ประเทศ/โซนของเซิร์ฟเวอร์ — NULL/ว่าง/'ไทย' = เซิร์ฟไทย, ค่าอื่น = ต่างประเทศ
alter table public.servers
  add column if not exists country text;

-- 2) สถานะการตรวจสอบไฟล์/ความปลอดภัย
--    'pending' = รอตรวจสอบ (default ปลอดภัย), 'checked' = ตรวจสอบไฟล์แล้ว
alter table public.servers
  add column if not exists file_status text not null default 'pending';

-- เซิร์ฟเดิมที่เป็นทางการ/ปักหมุดอยู่แล้ว ให้เริ่มต้นเป็น checked
-- (ถ้าไม่ต้องการให้แอดมินกดทีละตัว)
update public.servers
  set file_status = 'checked'
  where file_status = 'pending'
    and (is_official = true or is_pinned = true);

-- 3) รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
