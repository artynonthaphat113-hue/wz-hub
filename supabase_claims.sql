-- ============================================================
-- WZLIST.TH — นับจำนวนครั้งที่ผู้เล่นกดรับ/คัดลอก Gift Code
-- รันใน Supabase Dashboard > SQL Editor
-- ============================================================

alter table public.gift_codes
  add column if not exists claim_count integer not null default 0;

-- กันค่าติดลบ
alter table public.gift_codes
  drop constraint if exists gift_codes_claim_count_non_negative;

alter table public.gift_codes
  add constraint gift_codes_claim_count_non_negative
  check (claim_count >= 0);

-- Atomic increment ผ่าน RPC (security definer) — ใช้ได้แม้ API route
-- จะใช้ anon key เพราะ function bypass RLS ให้เฉพาะการ +1 นี้เท่านั้น
create or replace function public.increment_gift_claim(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_val integer;
begin
  update public.gift_codes
    set claim_count = claim_count + 1
    where id = p_id
  returning claim_count into new_val;

  return new_val;
end;
$$;

grant execute on function public.increment_gift_claim(uuid) to anon;

-- รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
