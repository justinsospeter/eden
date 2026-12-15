-- =============================================================================
-- EDEN — Dual Currency (USD & TZS) + Offers & Promo Codes
-- =============================================================================

-- 1. Currency configuration on properties (single live currency picked in admin: usd or tzs)
alter table public.properties
  add column if not exists price_display_mode text not null default 'usd'
    check (price_display_mode in ('usd', 'tzs')),
  add column if not exists usd_to_tzs_rate numeric(10,2) not null default 2700
    check (usd_to_tzs_rate > 0),
  add column if not exists auto_convert_currency boolean not null default true,
  add column if not exists nightly_rate_tzs integer,
  add column if not exists cleaning_fee_tzs integer;

update public.properties
set
  nightly_rate_tzs = coalesce(nightly_rate_tzs, round(nightly_rate_usd * usd_to_tzs_rate)::integer),
  cleaning_fee_tzs = coalesce(cleaning_fee_tzs, round(cleaning_fee_usd * usd_to_tzs_rate)::integer);

-- 2. Optional custom TZS rate on date overrides
alter table public.rate_overrides
  add column if not exists nightly_rate_tzs integer;

-- 3. Track applied promo/offer on guest inquiries
alter table public.inquiries
  add column if not exists promo_code text,
  add column if not exists promo_title text,
  add column if not exists discount_usd integer not null default 0;

-- 4. Promotions table (Automatic Offers + Guest Promo Codes)
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  kind text not null check (kind in ('offer', 'promo_code')),
  title text not null,
  code text,
  badge_text text,
  discount_type text not null check (discount_type in ('percentage', 'fixed_usd', 'fixed_tzs')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_nights integer not null default 1 check (min_nights >= 1),
  start_date date,
  end_date date,
  max_uses integer,
  uses_count integer not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_promotions_unique_code
  on public.promotions(property_id, lower(code))
  where code is not null and btrim(code) <> '';

create index if not exists idx_promotions_property_active
  on public.promotions(property_id, is_active, kind);

drop trigger if exists trg_promotions_updated_at on public.promotions;
create trigger trg_promotions_updated_at
  before update on public.promotions
  for each row execute function public.set_updated_at();

alter table public.promotions enable row level security;

drop policy if exists "Public can read active promotions" on public.promotions;
create policy "Public can read active promotions"
  on public.promotions for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Staff can read all promotions" on public.promotions;
create policy "Staff can read all promotions"
  on public.promotions for select
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager', 'editor', 'viewer')
  );

drop policy if exists "Operations can manage promotions" on public.promotions;
create policy "Operations can manage promotions"
  on public.promotions for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager')
  );

-- 5. Seed demo promotions (only visible when APP_MODE=demo)
do $$
declare
  v_prop_id uuid;
begin
  select id into v_prop_id from public.properties order by created_at asc limit 1;
  if v_prop_id is not null then
    if not exists (
      select 1 from public.promotions
      where property_id = v_prop_id and kind = 'offer' and title = 'Coastal Escape Offer'
    ) then
      insert into public.promotions (
        property_id, kind, title, code, badge_text,
        discount_type, discount_value, min_nights, is_active, is_demo
      ) values (
        v_prop_id, 'offer', 'Coastal Escape Offer', null, '15% OFF',
        'percentage', 15, 1, true, true
      );
    end if;

    if not exists (
      select 1 from public.promotions
      where property_id = v_prop_id and lower(code) = 'karibu10'
    ) then
      insert into public.promotions (
        property_id, kind, title, code, badge_text,
        discount_type, discount_value, min_nights, max_uses, is_active, is_demo
      ) values (
        v_prop_id, 'promo_code', 'Karibu Direct Welcome', 'KARIBU10', '10% OFF',
        'percentage', 10, 2, 100, true, true
      );
    end if;

    if not exists (
      select 1 from public.promotions
      where property_id = v_prop_id and lower(code) = 'eden50'
    ) then
      insert into public.promotions (
        property_id, kind, title, code, badge_text,
        discount_type, discount_value, min_nights, max_uses, is_active, is_demo
      ) values (
        v_prop_id, 'promo_code', 'Extended Stay Credit', 'EDEN50', '$50 OFF',
        'fixed_usd', 50, 3, 50, true, true
      );
    end if;
  end if;
end $$;
