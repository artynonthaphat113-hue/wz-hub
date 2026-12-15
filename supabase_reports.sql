-- ============================================================
-- WZLIST.TH — ตาราง server_reports (แจ้งไฟล์ต้องสงสัย/ลิงก์เสีย)
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

create table if not exists public.server_reports (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  reason text not null,
  detail text,
  created_at timestamptz not null default now()
);

alter table public.server_reports
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists server_id uuid,
  add column if not exists reason text,
  add column if not exists detail text,
  add column if not exists created_at timestamptz default now();

-- ผูก FK ถ้ายังไม่มี
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'server_reports_server_id_fkey'
  ) then
    alter table public.server_reports
      add constraint server_reports_server_id_fkey
      foreign key (server_id) references public.servers(id) on delete cascade;
  end if;
end $$;

-- PK ถ้าขาด
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'server_reports_pkey'
  ) then
    alter table public.server_reports
      add constraint server_reports_pkey primary key (id);
  end if;
end $$;

create index if not exists server_reports_server_id_idx on public.server_reports(server_id);
create index if not exists server_reports_created_at_idx on public.server_reports(created_at desc);

-- RLS: ไม่มีใครอ่าน/เขียนตรงจาก client —
-- ฝั่งเว็บใช้ /api/report (service role) และ /admin ใช้ service role เช่นกัน
alter table public.server_reports enable row level security;

-- รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
