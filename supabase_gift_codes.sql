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

create index if not exists gift_codes_server_id_idx on public.gift_codes(server_id);

-- เปิด RLS: ให้ทุกคนอ่านโค้ดได้ (เผื่อหน้าเว็บอยากแสดงทีหลัง)
-- แต่ไม่ให้ anon เพิ่ม/แก้/ลบโดยตรง — จัดการผ่าน /api/admin/* เท่านั้น
alter table public.gift_codes enable row level security;

create policy "gift_codes_select_public"
  on public.gift_codes
  for select
  to anon, authenticated
  using (true);

-- (ไม่มี policy insert/update/delete สำหรับ anon)
