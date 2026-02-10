-- =========================
-- extensions
-- =========================
create extension if not exists "pgcrypto";

-- =========================
-- trips
-- =========================
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  status text not null default 'active'
    check (status in ('active', 'archived')),

  title text,
  generated_text text,
  generated_at timestamptz,
  last_material_at timestamptz,

  is_free_readable boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists trips_user_id_idx
  on public.trips(user_id);

-- =========================
-- pins (中心テーブル / 1ピン=写真1枚)
-- =========================
create table if not exists public.pins (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,

  photo_url text,
  one_liner text,

  occurred_at timestamptz,
  lat double precision,
  lng double precision,

  order_index integer,

  pin_occurred_at timestamptz,
  day_index integer,

  time_bucket text
    check (time_bucket in ('morning', 'afternoon', 'evening', 'night')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pins_trip_id_idx
  on public.pins(trip_id);

create index if not exists pins_trip_order_idx
  on public.pins(trip_id, order_index);

-- =========================
-- subscriptions
-- =========================
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  provider text,
  provider_customer_id text,
  provider_subscription_id text,

  status text,

  current_period_start timestamptz,
  current_period_end timestamptz,

  cancel_at_period_end boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx
  on public.subscriptions(user_id);
