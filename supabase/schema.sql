-- =============================================================================
-- EDEN — Full Property Admin, Bookings & CMS Schema (Supabase Postgres)
-- Follows Supabase RLS & Postgres Best Practices:
--   - RLS enabled on every public table
--   - Admin authorization via app_metadata.role = 'admin' (never user_metadata)
--   - TO anon / TO authenticated clauses (never deprecated auth.role())
--   - (select ...) wrapper for RLS initPlan caching
--   - Zero PII exposure to anon (bookings & inquiries strictly admin-only)
-- =============================================================================

create extension if not exists pgcrypto;

-- Helper trigger for updated_at (SECURITY INVOKER by default)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Core Property & Full-Site CMS Document
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text not null,
  home_eyebrow text not null default 'Personal Host Villa · 6 Guests · 3 Suites · 250 Mbps',
  home_intro text not null default 'Limewashed arches, honed travertine stone, a private saltwater plunge pool, and a sunset ocean terrace — hosted personally in Masaki.',
  stamp_text text not null default 'Hosted with care · Book direct · ',
  location_label text not null,
  city text not null,
  country text not null,
  latitude double precision not null,
  longitude double precision not null,
  nightly_rate_usd integer not null check (nightly_rate_usd > 0),
  cleaning_fee_usd integer not null default 0 check (cleaning_fee_usd >= 0),
  direct_discount_pct integer not null default 12 check (direct_discount_pct >= 0 and direct_discount_pct <= 50),
  weekly_discount_pct integer not null default 8 check (weekly_discount_pct >= 0 and weekly_discount_pct <= 50),
  free_transfer_min_nights integer not null default 5 check (free_transfer_min_nights >= 0),
  max_guests integer not null default 6 check (max_guests >= 1),
  bedrooms integer not null default 3 check (bedrooms >= 0),
  beds integer not null default 4 check (beds >= 1),
  bathrooms numeric(3,1) not null default 3.5 check (bathrooms >= 0.5),
  wifi_mbps integer not null default 250 check (wifi_mbps >= 0),
  area_sqm integer not null default 310 check (area_sqm > 0),
  check_in_time text not null default '15:00',
  check_out_time text not null default '11:00',
  min_nights integer not null default 2 check (min_nights >= 1),
  rating numeric(3,2) not null default 4.96 check (rating >= 1 and rating <= 5),
  review_count integer not null default 84 check (review_count >= 0),
  airbnb_url text,
  whatsapp_number text not null default '255754000000',
  host_email text not null default 'hello@edenmasaki.com',
  host_name text not null,
  host_role text not null default 'Personal Host & Architectural Designer',
  host_superhost_since text not null default '2021',
  host_bio text not null,
  host_note text not null default '',
  host_response_time text not null default 'Under 45 mins',
  host_languages text[] not null default array['English', 'Swahili'],
  host_avatar_url text,
  hero_bw_image text not null default '/images/eden/hero-bw.jpg',
  hero_main_image text not null default '/images/eden/hero-pool.jpg',
  seo_title text not null,
  seo_description text not null,
  seo_keywords text[] not null default array[
    'Eden Masaki villa',
    'Dar es Salaam luxury Airbnb',
    'Masaki Peninsula vacation rental',
    'private plunge pool villa Tanzania',
    'book direct Airbnb Dar es Salaam'
  ],
  overview_heading text not null default 'DESIGNED FOR UNHURRIED COASTAL LIVING',
  editorial_intro text not null,
  editorial_story text[] not null default '{}',
  highlights jsonb not null default '[]'::jsonb,
  spaces jsonb not null default '[]'::jsonb,
  amenities jsonb not null default '[]'::jsonb,
  amenity_showcase_images jsonb not null default '[
    {"url":"/images/eden/workspace-nook.jpg","alt":"Sunlit arched workspace nook","label":"Dedicated Workspace","badge":"250 Mbps"},
    {"url":"/images/eden/spa-bath.jpg","alt":"Skylit travertine soaking tub","label":"Skylit Travertine Bath","badge":"Suite 01"}
  ]'::jsonb,
  seasonal_rates jsonb not null default '[]'::jsonb,
  house_rules jsonb not null default '[]'::jsonb,
  faqs jsonb not null default '[]'::jsonb,
  rating_breakdown jsonb not null default '[]'::jsonb,
  neighborhood_title text not null default 'MASAKI PENINSULA',
  neighborhood_description text not null default 'Dar es Salaam''s leafy, ocean-breeze coastal peninsula — walkable, quiet after dark, and moments from Coco Beach, independent roasters, yoga studios, and the Bongoyo Island boat pier.',
  travel_times jsonb not null default '[
    {"place":"Kawa Coffee & Dining Strip","time":"4 min walk"},
    {"place":"Coco Beach Promenade","time":"6 min walk"},
    {"place":"Slipway Pier (Bongoyo Ferry)","time":"7 min drive"},
    {"place":"Zanzibar Fast Ferry (Azam)","time":"22 min drive"},
    {"place":"Julius Nyerere Int''l Airport (DAR)","time":"38 min drive"}
  ]'::jsonb,
  arrival_title text not null default 'ARRIVAL & PRIVATE TRANSFERS',
  arrival_note text not null default 'Vetted private driver from DAR Airport ($30 USD, or complimentary on 5+ night direct stays). Exact gate pin & smart-lock code sent 24h before check-in.',
  ical_import_url text,
  footer_note text not null default '2026 © EDEN · MASAKI PENINSULA, DAR ES SALAAM',
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_properties_updated_at on public.properties;
create trigger trg_properties_updated_at
  before update on public.properties
  for each row execute function public.set_updated_at();

-- 2. Property Gallery Images
create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  url text not null,
  alt text not null,
  caption text,
  space_category text not null check (space_category in ('Exterior & Pool', 'Living & Dining', 'Bedrooms', 'Bath & Wellness', 'Workspace & Details')),
  is_hero boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_gallery_property_pos
  on public.gallery_images(property_id, position);

-- 3. Curated Nearby Places ("What's Near")
create table if not exists public.nearby_places (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Dining & Coffee', 'Beaches & Nature', 'Culture & Markets', 'Wellness & Nightlife')),
  travel_time text not null,
  travel_mode text not null default 'walk' check (travel_mode in ('walk', 'drive', 'boat')),
  latitude double precision not null,
  longitude double precision not null,
  host_tip text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_nearby_property_pos
  on public.nearby_places(property_id, position);

-- 4. Verified Guest Reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  guest_name text not null,
  guest_origin text not null,
  stay_month text not null,
  rating numeric(2,1) not null default 5.0 check (rating >= 1 and rating <= 5),
  quote text not null,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_reviews_property_published
  on public.reviews(property_id, is_published, created_at desc);

-- 5. Direct Booking Inquiries (public write-only; admin full CRUD)
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete set null,
  property_slug text not null default 'eden-masaki',
  guest_name text not null,
  guest_email text not null,
  guest_phone text,
  check_in date not null,
  check_out date not null,
  guests integer not null default 2 check (guests >= 1 and guests <= 16),
  estimated_total_usd integer,
  message text,
  host_notes text,
  status text not null default 'new' check (status in ('new', 'replied', 'confirmed', 'declined')),
  created_at timestamptz not null default now(),
  constraint chk_inquiries_checkout_after_checkin check (check_out > check_in)
);

create index if not exists idx_inquiries_created_at
  on public.inquiries(created_at desc);
create index if not exists idx_inquiries_status
  on public.inquiries(status, created_at desc);

-- 6. Bookings / Reservations (strictly admin-only — contains guest PII & gate codes)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  inquiry_id uuid references public.inquiries(id) on delete set null,
  confirmation_code text not null unique,
  source text not null default 'direct' check (source in ('direct', 'airbnb', 'whatsapp', 'owner')),
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'checked_in', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'deposit_paid', 'paid', 'refunded')),
  guest_name text not null,
  guest_email text,
  guest_phone text,
  check_in date not null,
  check_out date not null,
  guests integer not null default 2 check (guests >= 1 and guests <= 16),
  nightly_rate_usd integer not null default 240 check (nightly_rate_usd >= 0),
  cleaning_fee_usd integer not null default 45 check (cleaning_fee_usd >= 0),
  total_usd integer not null default 0 check (total_usd >= 0),
  gate_code text,
  host_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_bookings_checkout_after_checkin check (check_out > check_in)
);

create index if not exists idx_bookings_property_dates
  on public.bookings(property_id, check_in, check_out);
create index if not exists idx_bookings_status
  on public.bookings(status, check_in);

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- 7. Calendar Availability Blocks (NO PII — safe public read for availability checks)
-- Confirmed bookings automatically sync a mirror row here via trigger or admin writes.
create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  booking_id uuid unique references public.bookings(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null default 'owner' check (reason in ('booked', 'owner', 'maintenance', 'airbnb_sync')),
  label text,
  created_at timestamptz not null default now(),
  constraint chk_blocked_end_after_start check (end_date > start_date)
);

create index if not exists idx_blocked_dates_property_range
  on public.blocked_dates(property_id, start_date, end_date);

-- Keep blocked_dates automatically synchronized whenever a booking is inserted/updated/cancelled
create or replace function public.sync_booking_to_blocked_dates()
returns trigger
language plpgsql
as $$
begin
  if (tg_op = 'DELETE') then
    delete from public.blocked_dates where booking_id = old.id;
    return old;
  end if;

  if (new.status in ('confirmed', 'checked_in')) then
    insert into public.blocked_dates (property_id, booking_id, start_date, end_date, reason, label)
    values (new.property_id, new.id, new.check_in, new.check_out, 'booked', 'Reserved')
    on conflict (booking_id) do update
      set start_date = excluded.start_date,
          end_date = excluded.end_date,
          reason = 'booked',
          label = 'Reserved';
  else
    delete from public.blocked_dates where booking_id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_bookings_sync_blocked on public.bookings;
create trigger trg_bookings_sync_blocked
  after insert or update or delete on public.bookings
  for each row execute function public.sync_booking_to_blocked_dates();

-- 8. Custom Date-Range Nightly Rate Overrides (holiday surges, promo rates)
create table if not exists public.rate_overrides (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  nightly_rate_usd integer not null check (nightly_rate_usd > 0),
  label text not null,
  created_at timestamptz not null default now(),
  constraint chk_rate_override_end_after_start check (end_date > start_date)
);

create index if not exists idx_rate_overrides_property_range
  on public.rate_overrides(property_id, start_date, end_date);

-- =============================================================================
-- Row-Level Security (RLS) Policies
-- =============================================================================

alter table public.properties enable row level security;
alter table public.gallery_images enable row level security;
alter table public.nearby_places enable row level security;
alter table public.reviews enable row level security;
alter table public.inquiries enable row level security;
alter table public.bookings enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.rate_overrides enable row level security;

-- ---------- PUBLIC READ POLICIES (anon + authenticated) ----------
drop policy if exists "Public can read published properties" on public.properties;
create policy "Public can read published properties"
  on public.properties for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Public can read gallery images" on public.gallery_images;
create policy "Public can read gallery images"
  on public.gallery_images for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.properties p
      where p.id = gallery_images.property_id and p.is_published = true
    )
  );

drop policy if exists "Public can read nearby places" on public.nearby_places;
create policy "Public can read nearby places"
  on public.nearby_places for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.properties p
      where p.id = nearby_places.property_id and p.is_published = true
    )
  );

drop policy if exists "Public can read published reviews" on public.reviews;
create policy "Public can read published reviews"
  on public.reviews for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Public can read blocked dates" on public.blocked_dates;
create policy "Public can read blocked dates"
  on public.blocked_dates for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.properties p
      where p.id = blocked_dates.property_id and p.is_published = true
    )
  );

drop policy if exists "Public can read rate overrides" on public.rate_overrides;
create policy "Public can read rate overrides"
  on public.rate_overrides for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.properties p
      where p.id = rate_overrides.property_id and p.is_published = true
    )
  );

-- ---------- PUBLIC WRITE POLICY (Inquiries only) ----------
drop policy if exists "Public can submit booking inquiries" on public.inquiries;
create policy "Public can submit booking inquiries"
  on public.inquiries for insert
  to anon, authenticated
  with check (
    char_length(trim(guest_name)) >= 2
    and char_length(trim(guest_email)) >= 5
    and check_out > check_in
  );

-- ---------- ADMIN FULL ACCESS POLICIES (app_metadata.role = 'admin') ----------
drop policy if exists "Admin full access on properties" on public.properties;
create policy "Admin full access on properties"
  on public.properties for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on gallery_images" on public.gallery_images;
create policy "Admin full access on gallery_images"
  on public.gallery_images for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on nearby_places" on public.nearby_places;
create policy "Admin full access on nearby_places"
  on public.nearby_places for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on reviews" on public.reviews;
create policy "Admin full access on reviews"
  on public.reviews for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on inquiries" on public.inquiries;
create policy "Admin full access on inquiries"
  on public.inquiries for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on bookings" on public.bookings;
create policy "Admin full access on bookings"
  on public.bookings for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on blocked_dates" on public.blocked_dates;
create policy "Admin full access on blocked_dates"
  on public.blocked_dates for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

drop policy if exists "Admin full access on rate_overrides" on public.rate_overrides;
create policy "Admin full access on rate_overrides"
  on public.rate_overrides for all
  to authenticated
  using ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' )
  with check ( (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin' );

-- ---------- EXPLICIT DATA API GRANTS ----------
grant usage on schema public to anon, authenticated;

grant select on
  public.properties,
  public.gallery_images,
  public.nearby_places,
  public.reviews,
  public.blocked_dates,
  public.rate_overrides
  to anon, authenticated;

grant insert on public.inquiries to anon, authenticated;

grant insert, update, delete on
  public.properties,
  public.gallery_images,
  public.nearby_places,
  public.reviews,
  public.inquiries,
  public.bookings,
  public.blocked_dates,
  public.rate_overrides
  to authenticated;

grant select on
  public.inquiries,
  public.bookings
  to authenticated;

-- =============================================================================
-- Supabase Storage Bucket for CMS Media Uploads (eden-media)
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'eden-media',
  'eden-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view eden-media" on storage.objects;
create policy "Public can view eden-media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'eden-media');

drop policy if exists "Admin can upload eden-media" on storage.objects;
create policy "Admin can upload eden-media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

drop policy if exists "Admin can update eden-media" on storage.objects;
create policy "Admin can update eden-media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  )
  with check (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );

drop policy if exists "Admin can delete eden-media" on storage.objects;
create policy "Admin can delete eden-media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'eden-media'
    and (select (auth.jwt() -> 'app_metadata' ->> 'role')) = 'admin'
  );
