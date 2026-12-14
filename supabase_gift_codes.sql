-- ============================================================
-- WZLIST.TH — ตาราง gift_codes + RLS
-- รันใน Supabase Dashboard > SQL Editor
-- หน้า /admin จัดการโค้ดผ่าน service role (bypass RLS)
-- ============================================================

create table if not exists public.gift_codes (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  code text not null,
  description text,
  created_at timestamptz not null default now()
);

-- กันคอลัมน์ขาดถ้าตารางถูกสร้างไว้ก่อนหน้าแบบอื่น
alter table public.gift_codes
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists server_id uuid,
  add column if not exists code text,
  add column if not exists description text,
  add column if not exists created_at timestamptz default now();

-- ถ้าตารางเดิมไม่มี PK ให้เติม (รันเฉพาะครั้งแรกที่สร้าง)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'gift_codes_pkey'
  ) then
    alter table public.gift_codes
      add constraint gift_codes_pkey primary key (id);
  end if;
end $$;

create index if not exists gift_codes_server_id_idx on public.gift_codes(server_id);

-- เปิด RLS: ให้ทุกคนอ่านโค้ดได้ (เผื่อหน้าเว็บอยากแสดงทีหลัง)
-- แต่ไม่ให้ anon เพิ่ม/แก้/ลบโดยตรง — จัดการผ่าน /api/admin/* เท่านั้น
alter table public.gift_codes enable row level security;

-- ลบ policy เก่าที่ซ้ำก่อนสร้างใหม่ (idempotent)
drop policy if exists "gift_codes_select_public" on public.gift_codes;

create policy "gift_codes_select_public"
  on public.gift_codes
  for select
  to anon, authenticated
  using (true);

-- (ไม่มี policy insert/update/delete สำหรับ anon)

-- รีเฟรช PostgREST schema cache ทันที ไม่ต้องรอ
notify pgrst, 'reload schema';
