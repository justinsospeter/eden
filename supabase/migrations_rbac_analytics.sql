-- =============================================================================
-- EDEN — Role-Based Access Control (RBAC), Team Directory & Visitor Analytics
-- =============================================================================

-- 1. Website Visitor Tracking Table (Privacy-First, No PII)
create table if not exists public.page_visits (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete cascade,
  visitor_id text not null,
  path text not null default '/',
  referrer text,
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet')),
  timezone text,
  visited_at timestamptz not null default now()
);

create index if not exists idx_page_visits_visited_at
  on public.page_visits(visited_at desc);

create index if not exists idx_page_visits_visitor_date
  on public.page_visits(visited_at, visitor_id);

-- 2. Admin Team Directory & Role Assignment Metadata
create table if not exists public.admin_users (
  id uuid primary key,
  email text not null unique,
  full_name text,
  role text not null default 'viewer' check (role in ('owner', 'manager', 'editor', 'viewer')),
  is_temporary boolean not null default false,
  invited_by text,
  status text not null default 'active' check (status in ('active', 'invited', 'revoked')),
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

alter table public.page_visits enable row level security;
alter table public.admin_users enable row level security;

-- =============================================================================
-- Granular Role-Based RLS Policies (app_metadata.role)
-- Roles:
--   owner (or legacy admin): Full access to everything + Team management
--   manager: Bookings, Inquiries, Calendar, Rate Overrides, Reviews, Analytics
--   editor:  Full-Site CMS (Properties, Gallery, Nearby, Storage), Reviews, Analytics
--   viewer:  Read-only Dashboard & Visitor Analytics
-- =============================================================================

-- --- page_visits ---
drop policy if exists "Public can log page visits" on public.page_visits;
create policy "Public can log page visits"
  on public.page_visits for insert
  to anon, authenticated
  with check (char_length(trim(visitor_id)) >= 6);

drop policy if exists "Staff can read page visits" on public.page_visits;
create policy "Staff can read page visits"
  on public.page_visits for select
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager', 'editor', 'viewer')
  );

-- --- admin_users ---
drop policy if exists "Owners full access on admin_users" on public.admin_users;
create policy "Owners full access on admin_users"
  on public.admin_users for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin')
  );

-- --- properties ---
drop policy if exists "Admin full access on properties" on public.properties;
drop policy if exists "Staff can read all properties" on public.properties;
create policy "Staff can read all properties"
  on public.properties for select
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager', 'editor', 'viewer')
  );

drop policy if exists "CMS editors can modify properties" on public.properties;
create policy "CMS editors can modify properties"
  on public.properties for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  );

-- --- gallery_images ---
drop policy if exists "Admin full access on gallery_images" on public.gallery_images;
create policy "CMS editors full access on gallery_images"
  on public.gallery_images for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  );

-- --- nearby_places ---
drop policy if exists "Admin full access on nearby_places" on public.nearby_places;
create policy "CMS editors full access on nearby_places"
  on public.nearby_places for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  );

-- --- reviews ---
drop policy if exists "Admin full access on reviews" on public.reviews;
create policy "Staff can read all reviews"
  on public.reviews for select
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager', 'editor', 'viewer')
  );

drop policy if exists "Managers and editors can manage reviews" on public.reviews;
create policy "Managers and editors can manage reviews"
  on public.reviews for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager', 'editor')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role'))
      in ('owner', 'admin', 'manager', 'editor')
  );

-- --- bookings (STRICT: Owner & Manager ONLY) ---
drop policy if exists "Admin full access on bookings" on public.bookings;
create policy "Operations full access on bookings"
  on public.bookings for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  );

-- --- inquiries (STRICT: Owner & Manager ONLY) ---
drop policy if exists "Admin full access on inquiries" on public.inquiries;
create policy "Operations full access on inquiries"
  on public.inquiries for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  );

-- --- blocked_dates & rate_overrides (Writes: Owner & Manager ONLY) ---
drop policy if exists "Admin full access on blocked_dates" on public.blocked_dates;
create policy "Operations full access on blocked_dates"
  on public.blocked_dates for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  );

drop policy if exists "Admin full access on rate_overrides" on public.rate_overrides;
create policy "Operations full access on rate_overrides"
  on public.rate_overrides for all
  to authenticated
  using (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  )
  with check (
    (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'manager')
  );

-- --- Storage (eden-media): Owner & Editor ONLY ---
drop policy if exists "Admin can upload eden-media" on storage.objects;
create policy "Admin can upload eden-media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  );

drop policy if exists "Admin can update eden-media" on storage.objects;
create policy "Admin can update eden-media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  )
  with check (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  );

drop policy if exists "Admin can delete eden-media" on storage.objects;
create policy "Admin can delete eden-media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) in ('owner', 'admin', 'editor')
  );

-- Explicit Grants
grant insert on public.page_visits to anon, authenticated;
grant select on public.page_visits to authenticated;
grant select, insert, update, delete on public.admin_users to authenticated;

-- Sync existing auth.users into public.admin_users
insert into public.admin_users (id, email, full_name, role, is_temporary, invited_by, status, last_sign_in_at)
select
  u.id,
  u.email,
  case
    when u.email = 'makabejustin@gmail.com' then 'Justin Makabe (Temp Admin)'
    when u.email = 'eden.admin@gmail.com' then 'Baraka Mushi (Primary Host)'
    else split_part(u.email, '@', 1)
  end,
  case
    when (u.raw_app_meta_data ->> 'role') in ('owner', 'manager', 'editor', 'viewer')
      then (u.raw_app_meta_data ->> 'role')
    else 'owner'
  end,
  coalesce((u.raw_app_meta_data ->> 'is_temporary')::boolean, false),
  'system',
  'active',
  u.last_sign_in_at
from auth.users u
where u.email is not null
on conflict (id) do update
  set role = excluded.role,
      is_temporary = excluded.is_temporary,
      last_sign_in_at = coalesce(excluded.last_sign_in_at, public.admin_users.last_sign_in_at);

-- Seed realistic 35-day baseline visits only if page_visits is currently empty
do $$
declare
  v_prop_id uuid;
  v_count integer;
  d integer;
  v integer;
  v_daily integer;
  v_refs text[] := array['google.com', 'airbnb.com', 'instagram.com', 'direct', 'direct', 'direct', 'tripadvisor.com'];
  v_devs text[] := array['mobile', 'mobile', 'desktop', 'desktop', 'desktop', 'tablet'];
  v_tzs text[] := array['Africa/Dar_es_Salaam', 'Europe/London', 'Africa/Nairobi', 'America/New_York', 'Europe/Stockholm', 'Africa/Johannesburg'];
begin
  select id into v_prop_id from public.properties order by created_at asc limit 1;
  select count(*) into v_count from public.page_visits;

  if v_prop_id is not null and v_count = 0 then
    for d in 0..34 loop
      v_daily := 8 + ((d * 7) % 14);
      for v in 1..v_daily loop
        insert into public.page_visits (property_id, visitor_id, path, referrer, device_type, timezone, visited_at)
        values (
          v_prop_id,
          'vis_' || lpad(((d * 19 + v) % 180)::text, 4, '0'),
          '/',
          v_refs[1 + ((d + v) % array_length(v_refs, 1))],
          v_devs[1 + ((d + v * 2) % array_length(v_devs, 1))],
          v_tzs[1 + ((d + v * 3) % array_length(v_tzs, 1))],
          now() - make_interval(days => d, hours => (v % 18), mins => ((v * 17) % 59))
        );
      end loop;
    end loop;
  end if;
end $$;
