-- ============================================================
-- WZLIST.TH — Site Visitors / Page Views Counter
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

-- 1) ตารางเก็บสถิติรวมของเว็บไซต์ (row เดียว id = 'main')
create table if not exists public.site_stats (
  id text primary key default 'main',
  page_views bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.site_stats enable row level security;

drop policy if exists "site_stats_select_anon" on public.site_stats;
create policy "site_stats_select_anon"
  on public.site_stats for select
  to anon
  using (true);

insert into public.site_stats (id, page_views)
values ('main', 0)
on conflict (id) do nothing;

-- 2) RPC atomic increment — +1 ต่อครั้งปลอดภัยแม้คนเข้าพร้อมกัน
create or replace function public.increment_page_views()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  new_val bigint;
begin
  insert into public.site_stats (id, page_views, updated_at)
  values ('main', 1, now())
  on conflict (id) do update
    set page_views = public.site_stats.page_views + 1,
        updated_at = now()
  returning page_views into new_val;

  return new_val;
end;
$$;

grant execute on function public.increment_page_views() to anon;

-- 3) รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
