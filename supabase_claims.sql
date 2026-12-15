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

-- รีเฟรช PostgREST schema cache
notify pgrst, 'reload schema';
