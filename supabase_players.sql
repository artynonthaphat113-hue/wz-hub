-- ============================================================
-- WZLIST.TH — เพิ่ม show_players + เปลี่ยน online_players เป็น text
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) คอลัมน์ควบคุมการแสดงจำนวนผู้เล่น (default: แสดง)
alter table public.servers
  add column if not exists show_players boolean not null default true;

-- 2) เปลี่ยน online_players จากตัวเลขเป็น text
--    รองรับค่าเช่น "500+", "1,200+", "3,410"
do $$
begin
  -- เฉพาะตอนที่คอลัมน์ยังเป็น integer/numeric อยู่
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'servers'
      and column_name = 'online_players'
      and data_type in ('integer', 'bigint', 'smallint', 'numeric', 'real', 'double precision')
  ) then
    alter table public.servers
      alter column online_players type text
      using online_players::text;
  end if;
end $$;

-- 3) ถ้าคอลัมน์ยังไม่มีเลย ให้สร้างเป็น text
alter table public.servers
  add column if not exists online_players text;

-- 4) รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
