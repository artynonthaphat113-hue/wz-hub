-- ============================================================
-- WZLIST.TH — servers.link_status / checked_at / check_note
-- (ผลการตรวจลิงก์/ไฟล์จริงผ่าน /api/admin/check-server)
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

alter table public.servers
  add column if not exists link_status text not null default 'unchecked';

alter table public.servers
  add column if not exists checked_at timestamptz;

alter table public.servers
  add column if not exists check_note text;

-- ค่าเริ่มต้นปลอดภัย: เซิร์ฟที่ตรวจไฟล์แล้ว (file_status='checked')
-- ให้ link_status เริ่มที่ 'ok' เพื่อไม่ให้หน้าจอแสดงเตือนผิด
update public.servers
  set link_status = 'ok'
  where link_status = 'unchecked' and file_status = 'checked';

-- site_settings keys สำหรับ maintenance mode + ขยาย ALLOWED_KEYS ฝั่ง API
insert into public.site_settings (key, value) values
  ('maintenance_enabled', '0'),
  ('maintenance_message', '')
on conflict (key) do nothing;

notify pgrst, 'reload schema';
