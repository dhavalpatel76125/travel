-- L D Tours & Travels: step 2 — stops, buses, bus timings (services), fares and settings in the database,
-- so the admin panel can manage them.
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Safe to run again: it only creates what is missing and never overwrites your edits.

-- ---------- stops (cities) ----------
create table if not exists public.stops (
  code        text primary key check (code ~ '^[A-Z]{2,5}$'),
  name        text not null check (length(name) between 2 and 40),
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  sort        integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- buses ----------
-- layout: berths per row, left of the aisle + right of the aisle.
--   '1+2' = single + double (2+1 sleeper, 3 a row)   '1+1' = single + single (2 a row)   '2+2' = double + double (4 a row)
-- Berth codes: L1, L2 ... on the lower deck, U1, U2 ... on the upper deck, numbered row by row, left to right.
create table if not exists public.buses (
  code         text primary key check (code ~ '^[A-Z0-9-]{1,10}$'),
  name         text not null check (length(name) between 2 and 40),
  model        text not null default 'Volvo AC sleeper',
  reg_no       text,
  layout       text not null default '1+2' check (layout in ('1+2', '1+1', '2+2')),
  lower_rows   integer not null default 6 check (lower_rows between 0 and 15),
  upper_rows   integer not null default 6 check (upper_rows between 0 and 15),
  blocked      text[] not null default '{}',      -- berths never sold (staff, broken)
  lower_extra  integer not null default 0 check (lower_extra between 0 and 5000), -- extra rupees for a lower-deck berth
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  check (lower_rows + upper_rows > 0)
);

-- ---------- services (bus timings) ----------
-- stops: the route in travel order, [{ "stop": "RJT", "time": "21:00", "day": 0 }, ...]; day = days after departure.
-- days: weekdays the service leaves its first stop (0 = Sunday ... 6 = Saturday).
create table if not exists public.services (
  code        text primary key check (code ~ '^[A-Z0-9-]{2,12}$'),
  bus_code    text not null references public.buses (code) on update cascade,
  shift       text not null default 'day' check (shift in ('day', 'night')),
  stops       jsonb not null check (jsonb_typeof(stops) = 'array' and jsonb_array_length(stops) >= 2),
  days        integer[] not null default '{0,1,2,3,4,5,6}',
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- fares ----------
-- One row per pair of stops, same fare both ways. The pair is stored in alphabetical order (from_stop < to_stop).
create table if not exists public.fares (
  from_stop  text not null references public.stops (code) on update cascade on delete cascade,
  to_stop    text not null references public.stops (code) on update cascade on delete cascade,
  amount     integer not null check (amount > 0 and amount < 100000),
  primary key (from_stop, to_stop),
  check (from_stop < to_stop)
);

-- ---------- settings (one row) ----------
create table if not exists public.settings (
  id    integer primary key default 1 check (id = 1),
  data  jsonb not null
);

-- ---------- booking search (admin): one lower-case text column with PNR, phone, email and passenger names ----------
alter table public.bookings
  add column if not exists search text
  generated always as (lower(pnr || ' ' || phone || ' ' || coalesce(email, '') || ' ' || passengers::text)) stored;
create index if not exists bookings_trip_date_idx on public.bookings (trip_date);

alter table public.stops    enable row level security;
alter table public.buses    enable row level security;
alter table public.services enable row level security;
alter table public.fares    enable row level security;
alter table public.settings enable row level security;

-- ---------- starting data (the demo network; edit it in the admin panel) ----------
insert into public.stops (code, name, lat, lng, sort) values
  ('RJT', 'Rajkot',    22.3039, 70.8022, 1),
  ('AMD', 'Ahmedabad', 23.0225, 72.5714, 2),
  ('BRC', 'Vadodara',  22.3072, 73.1812, 3),
  ('STV', 'Surat',     21.1702, 72.8311, 4)
on conflict (code) do nothing;

insert into public.buses (code, name, model, layout, lower_rows, upper_rows) values
  ('C1', 'Coach 1', 'Volvo AC sleeper', '1+2', 6, 6),
  ('C2', 'Coach 2', 'Volvo AC sleeper', '1+2', 6, 6)
on conflict (code) do nothing;

insert into public.services (code, bus_code, shift, stops) values
  ('LD101', 'C1', 'night', '[{"stop":"RJT","time":"21:00","day":0},{"stop":"AMD","time":"01:00","day":1},{"stop":"BRC","time":"02:45","day":1},{"stop":"STV","time":"05:15","day":1}]'),
  ('LD102', 'C1', 'day',   '[{"stop":"STV","time":"10:00","day":0},{"stop":"BRC","time":"12:30","day":0},{"stop":"AMD","time":"14:15","day":0},{"stop":"RJT","time":"18:15","day":0}]'),
  ('LD201', 'C2', 'day',   '[{"stop":"RJT","time":"08:30","day":0},{"stop":"AMD","time":"12:30","day":0},{"stop":"BRC","time":"14:15","day":0},{"stop":"STV","time":"16:45","day":0}]'),
  ('LD202', 'C2', 'night', '[{"stop":"STV","time":"22:00","day":0},{"stop":"BRC","time":"00:30","day":1},{"stop":"AMD","time":"02:15","day":1},{"stop":"RJT","time":"06:15","day":1}]')
on conflict (code) do nothing;

insert into public.fares (from_stop, to_stop, amount) values
  ('AMD', 'RJT', 500),
  ('BRC', 'RJT', 700),
  ('RJT', 'STV', 900),
  ('AMD', 'BRC', 300),
  ('AMD', 'STV', 550),
  ('BRC', 'STV', 350)
on conflict (from_stop, to_stop) do nothing;

insert into public.settings (id, data) values (1, '{
  "phone": "92749 66262",
  "whatsapp": "919274966262",
  "holdMinutes": 10,
  "bookingDaysAhead": 30,
  "maxSeatsPerBooking": 6,
  "gstRate": 5,
  "refundRules": [
    { "minHours": 24, "percent": 90 },
    { "minHours": 6,  "percent": 50 },
    { "minHours": 0,  "percent": 0 }
  ]
}')
on conflict (id) do nothing;
