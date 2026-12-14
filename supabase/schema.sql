-- L D Tours & Travels: database schema for Supabase (Postgres).
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Safe to run again: it drops and recreates the functions, and creates tables only if missing.
--
-- Stops, coaches, timetables and fares live in lib/config.js. The database holds what changes:
-- bookings, the berths they occupy, and expenses.
-- Every table has Row Level Security ON with no policies, so the public (anon) key can read nothing.
-- The app talks to the database only from the server, with the secret key.

create extension if not exists btree_gist;

-- ---------- tables ----------

create table if not exists public.bookings (
  id             uuid primary key default gen_random_uuid(),
  pnr            text not null unique,
  service_code   text not null,
  trip_date      date not null,            -- departure date of the service from its first stop
  from_stop      text not null,
  to_stop        text not null,
  seats          text[] not null,
  passengers     jsonb not null,           -- [{ "seat": "L4", "name": "...", "age": 34, "gender": "F" }]
  phone          text not null,
  email          text,
  amount         integer not null check (amount >= 0),
  status         text not null default 'pending'
                 check (status in ('pending', 'confirmed', 'cancelled', 'expired')),
  payment_ref    text,
  hold_until     timestamptz,
  refund_amount  integer,
  created_at     timestamptz not null default now(),
  paid_at        timestamptz,
  cancelled_at   timestamptz
);
create index if not exists bookings_trip_idx on public.bookings (service_code, trip_date);
create index if not exists bookings_phone_idx on public.bookings (phone);
create index if not exists bookings_created_idx on public.bookings (created_at);
create index if not exists bookings_status_idx on public.bookings (status);

-- One row per berth per booking. seg = [fromIndex, toIndex) along the service's stops,
-- so a berth can be sold Rajkot->Ahmedabad and again Ahmedabad->Surat on the same trip.
-- The exclusion constraint makes double booking impossible, even with two buyers at the same second.
create table if not exists public.booked_seats (
  id            bigint generated always as identity primary key,
  booking_id    uuid not null references public.bookings (id) on delete cascade,
  service_code  text not null,
  trip_date     date not null,
  seat          text not null,
  seg           int4range not null,
  gender        text,
  constraint booked_seats_no_overlap
    exclude using gist (service_code with =, trip_date with =, seat with =, seg with &&)
);
create index if not exists booked_seats_booking_idx on public.booked_seats (booking_id);

create table if not exists public.expenses (
  id          bigint generated always as identity primary key,
  spent_on    date not null default current_date,
  bus_code    text,                      -- 'C1', 'C2' or null for the office
  category    text not null,
  amount      integer not null check (amount > 0),
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists expenses_spent_idx on public.expenses (spent_on);

alter table public.bookings     enable row level security;
alter table public.booked_seats enable row level security;
alter table public.expenses     enable row level security;

-- ---------- functions ----------

-- Unpaid bookings past their hold time become 'expired' and free their berths.
create or replace function public.release_expired_holds()
returns void
language sql
as $$
  with exp as (
    update public.bookings
       set status = 'expired', hold_until = null
     where status = 'pending' and hold_until < now()
    returning id
  )
  delete from public.booked_seats where booking_id in (select id from exp);
$$;

-- Berths taken on a trip for the part of the route [p_seg_from, p_seg_to).
create or replace function public.taken_seats(p_service text, p_date date, p_seg_from int, p_seg_to int)
returns table (seat text, gender text)
language plpgsql
as $$
begin
  perform public.release_expired_holds();
  return query
    select s.seat, s.gender
      from public.booked_seats s
     where s.service_code = p_service
       and s.trip_date = p_date
       and s.seg && int4range(p_seg_from, p_seg_to);
end;
$$;

-- Creates a pending booking and holds its berths. Returns the PNR.
-- Raises 'SEAT_TAKEN' if any berth is already taken for an overlapping part of the route.
create or replace function public.create_booking(
  p_service     text,
  p_date        date,
  p_from        text,
  p_to          text,
  p_seg_from    int,
  p_seg_to      int,
  p_seats       text[],
  p_genders     text[],
  p_passengers  jsonb,
  p_phone       text,
  p_email       text,
  p_amount      int,
  p_hold_minutes int default 10
)
returns text
language plpgsql
as $$
declare
  v_id  uuid;
  v_pnr text;
  i     int;
begin
  if p_seg_from >= p_seg_to then
    raise exception 'BAD_SEGMENT';
  end if;
  if coalesce(array_length(p_seats, 1), 0) = 0
     or array_length(p_seats, 1) <> coalesce(array_length(p_genders, 1), 0) then
    raise exception 'BAD_SEATS';
  end if;

  perform public.release_expired_holds();

  loop
    v_pnr := 'LD' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from public.bookings where pnr = v_pnr);
  end loop;

  insert into public.bookings
    (pnr, service_code, trip_date, from_stop, to_stop, seats, passengers, phone, email, amount, status, hold_until)
  values
    (v_pnr, p_service, p_date, p_from, p_to, p_seats, p_passengers, p_phone, nullif(p_email, ''), p_amount,
     'pending', now() + make_interval(mins => p_hold_minutes))
  returning id into v_id;

  for i in 1 .. array_length(p_seats, 1) loop
    insert into public.booked_seats (booking_id, service_code, trip_date, seat, seg, gender)
    values (v_id, p_service, p_date, p_seats[i], int4range(p_seg_from, p_seg_to), p_genders[i]);
  end loop;

  return v_pnr;
exception
  when exclusion_violation or unique_violation then
    raise exception 'SEAT_TAKEN';
end;
$$;

-- Marks a pending booking as paid. Returns the booking's status afterwards:
-- 'confirmed', 'expired' (hold ran out), 'cancelled', or 'not_found'.
create or replace function public.confirm_payment(p_pnr text)
returns text
language plpgsql
as $$
declare
  v_status text;
begin
  perform public.release_expired_holds();

  update public.bookings
     set status = 'confirmed',
         paid_at = now(),
         hold_until = null,
         payment_ref = 'UPI' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDDHH24MISS')
   where pnr = p_pnr and status = 'pending'
  returning status into v_status;

  if v_status is null then
    select status into v_status from public.bookings where pnr = p_pnr;
  end if;
  return coalesce(v_status, 'not_found');
end;
$$;

-- Cancels a booking and frees its berths. Returns 'cancelled' or 'not_cancellable'.
create or replace function public.cancel_booking(p_pnr text, p_refund int)
returns text
language plpgsql
as $$
declare
  v_id uuid;
begin
  update public.bookings
     set status = 'cancelled', cancelled_at = now(), hold_until = null, refund_amount = greatest(p_refund, 0)
   where pnr = p_pnr and status in ('confirmed', 'pending')
  returning id into v_id;

  if v_id is null then
    return 'not_cancellable';
  end if;
  delete from public.booked_seats where booking_id = v_id;
  return 'cancelled';
end;
$$;

-- Only the server (secret / service_role key) may call these.
revoke execute on function public.release_expired_holds() from public, anon, authenticated;
revoke execute on function public.taken_seats(text, date, int, int) from public, anon, authenticated;
revoke execute on function public.create_booking(text, date, text, text, int, int, text[], text[], jsonb, text, text, int, int) from public, anon, authenticated;
revoke execute on function public.confirm_payment(text) from public, anon, authenticated;
revoke execute on function public.cancel_booking(text, int) from public, anon, authenticated;
grant execute on function public.release_expired_holds() to service_role;
grant execute on function public.taken_seats(text, date, int, int) to service_role;
grant execute on function public.create_booking(text, date, text, text, int, int, text[], text[], jsonb, text, text, int, int) to service_role;
grant execute on function public.confirm_payment(text) to service_role;
grant execute on function public.cancel_booking(text, int) to service_role;
