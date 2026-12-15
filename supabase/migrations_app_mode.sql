-- =============================================================================
-- EDEN — Demo vs Live Mode Partitioning (is_demo column)
-- Allows instant switching between APP_MODE=demo and APP_MODE=live without
-- losing seeded demo records or polluting live analytics/bookings.
-- =============================================================================

alter table public.page_visits add column if not exists is_demo boolean not null default false;
alter table public.bookings add column if not exists is_demo boolean not null default false;
alter table public.inquiries add column if not exists is_demo boolean not null default false;
alter table public.blocked_dates add column if not exists is_demo boolean not null default false;
alter table public.rate_overrides add column if not exists is_demo boolean not null default false;
alter table public.reviews add column if not exists is_demo boolean not null default false;

create index if not exists idx_page_visits_demo_visited
  on public.page_visits(is_demo, visited_at desc);

create index if not exists idx_blocked_dates_demo_range
  on public.blocked_dates(is_demo, start_date, end_date);

-- Ensure booking -> blocked_dates sync trigger preserves is_demo flag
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
    insert into public.blocked_dates (property_id, booking_id, start_date, end_date, reason, label, is_demo)
    values (new.property_id, new.id, new.check_in, new.check_out, 'booked', 'Reserved', new.is_demo)
    on conflict (booking_id) do update
      set start_date = excluded.start_date,
          end_date = excluded.end_date,
          reason = 'booked',
          label = 'Reserved',
          is_demo = excluded.is_demo;
  else
    delete from public.blocked_dates where booking_id = new.id;
  end if;

  return new;
end;
$$;

-- Tag existing seeded demo records cleanly (real records keep is_demo = false)
update public.page_visits
set is_demo = true
where visitor_id like 'vis_%';

update public.bookings
set is_demo = true
where confirmation_code in ('EDN-2612A', 'EDN-2612B', 'EDN-2701C');

update public.blocked_dates
set is_demo = true
where label = 'Limewash Courtyard Touch-up & Pool Filter Service'
   or booking_id in (select id from public.bookings where is_demo = true);

update public.inquiries
set is_demo = true
where guest_email in ('elena.rostova@example.com', 'juma.k@example.com');

update public.rate_overrides
set is_demo = true
where label = 'Festive High Summer Rate';

update public.reviews
set is_demo = true
where guest_name in ('Zuri & Daniel K.', 'Claire Beaumont', 'Tariq Al-Harthy', 'Neema & Marcus O.');
