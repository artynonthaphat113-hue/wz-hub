-- ============================================================
-- WZLIST.TH — ตาราง gift_codes + RLS
-- รันใน Supabase Dashboard > SQL Editor
-- หน้า /admin จัดการโค้ดผ่าน service role (bypass RLS)
-- ============================================================

create table if not exists public.gift_codes (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  code text,
  code_string text,
  description text,
  created_at timestamptz not null default now()
);

-- กันคอลัมน์ขาดถ้าตารางถูกสร้างไว้ก่อนหน้าแบบอื่น (idempotent)
alter table public.gift_codes
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists server_id uuid,
  add column if not exists code text,
  add column if not exists code_string text,
  add column if not exists description text,
  add column if not exists created_at timestamptz default now();

-- ผูก FK ถ้ายังไม่มี (server_id อ้าง servers(id) ลบตามกัน)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'gift_codes_server_id_fkey'
  ) then
    alter table public.gift_codes
      add constraint gift_codes_server_id_fkey
      foreign key (server_id) references public.servers(id) on delete cascade;
  end if;
end $$;

-- PK ถ้าขาด
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'gift_codes_pkey'
  ) then
    alter table public.gift_codes
      add constraint gift_codes_pkey primary key (id);
  end if;
end $$;

-- ผ่อน NOT NULL ของ code/code_string เพื่อไม่ให้ insert ฝั่ง API ติด constraint
-- (API ส่งทั้งสองคอลัมน์เสมอ ค่าเดียวกัน)
alter table public.gift_codes alter column code drop not null;
alter table public.gift_codes alter column code_string drop not null;
alter table public.gift_codes alter column server_id drop not null;

create index if not exists gift_codes_server_id_idx on public.gift_codes(server_id);

-- เปิด RLS: ให้ทุกคนอ่านโค้ดได้ แต่ไม่ให้ anon เขียนโดยตรง
alter table public.gift_codes enable row level security;

drop policy if exists "gift_codes_select_public" on public.gift_codes;

create policy "gift_codes_select_public"
  on public.gift_codes
  for select
  to anon, authenticated
  using (true);

-- (ไม่มี policy insert/update/delete สำหรับ anon)

-- รีเฟรช PostgREST schema cache ทันที
notify pgrst, 'reload schema';
