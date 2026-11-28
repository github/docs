-- =====================================================================
-- 001_schema.sql — Workspace App core schema (PostgreSQL / Supabase)
-- =====================================================================
create schema if not exists app;

-- Supabase already ships these roles; this block only matters for local/test DBs.
do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;

-- ---------------------------------------------------------------- enums
create type customer_type  as enum ('student', 'non_student');
create type staff_role     as enum ('shift', 'admin');           -- owner lives in owner_identity (ghost)
create type space_kind     as enum ('floor', 'room', 'classroom');
create type session_status as enum ('active', 'closed');
create type pay_status     as enum ('pending', 'paid', 'failed', 'refunded');
create type pay_method     as enum ('online', 'cash');
create type pay_kind       as enum ('session', 'order', 'hours', 'day_pass', 'offer');
create type order_status   as enum ('new', 'preparing', 'ready', 'delivered', 'cancelled');
create type offer_period   as enum ('weekly', 'monthly');

-- ------------------------------------------------------------- settings
create table app_settings (
  key   text primary key,
  value text not null
);

-- --------------------------------------------------------------- people
create table customers (
  id              uuid primary key default gen_random_uuid(),
  auth_user_id    uuid unique,
  name            text not null check (length(trim(name)) >= 2),
  phone           text not null unique check (phone ~ '^01[0125][0-9]{8}$'),   -- Egyptian mobile
  email           text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  customer_type   customer_type not null,
  email_confirmed boolean not null default false,
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz
);

create table staff (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique not null,
  name         text not null,
  role         staff_role not null,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Ghost owner: intentionally NOT part of `staff`; no policy, no grant -> invisible to every API role.
create table owner_identity (
  auth_user_id uuid primary key
);

-- --------------------------------------------------------------- spaces & prices
create table spaces (
  code   text primary key,                 -- floor1, floor2, room_small, room_medium, room_large, classroom
  name   text not null,
  kind   space_kind not null,
  active boolean not null default true
);

create table pricing_rules (
  id            bigint generated always as identity primary key,
  space_code    text not null references spaces(code),
  customer_type customer_type,             -- NULL = applies to every customer (rooms)
  hourly_rate   numeric(10,2) check (hourly_rate is null or hourly_rate >= 0),
  day_cap       numeric(10,2) check (day_cap is null or day_cap >= 0),   -- NULL = no full-day offer
  active        boolean not null default true,
  updated_at    timestamptz not null default now()
);
create unique index pricing_rules_unique_typed
  on pricing_rules (space_code, customer_type) where active and customer_type is not null;
create unique index pricing_rules_unique_generic
  on pricing_rules (space_code) where active and customer_type is null;

-- ------------------------------------------------------------ sessions
create table sessions (
  id               uuid primary key default gen_random_uuid(),
  customer_id      uuid not null references customers(id),
  space_code       text not null references spaces(code),
  opened_by_staff  uuid references staff(id),            -- NULL = customer self-service
  opened_at        timestamptz not null default now(),
  closed_at        timestamptz,
  closed_by_staff  uuid references staff(id),
  status           session_status not null default 'active',
  real_minutes     numeric(10,2),
  billed_minutes   int,
  pack_minutes_used int not null default 0,
  amount           numeric(10,2),
  payment_status   text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'free')),
  check ((status = 'active') = (closed_at is null))
);
-- one active session per customer (prevents double counting / sharing an account)
create unique index sessions_one_active_per_customer on sessions (customer_id) where status = 'active';
create index sessions_customer_idx on sessions (customer_id, opened_at);

-- ------------------------------------------------------------ prepaid hours / offers / day passes
create table offers (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  period        offer_period not null,
  space_code    text not null references spaces(code),
  minutes       int not null check (minutes > 0),
  price         numeric(10,2) not null check (price >= 0),
  valid_days    int not null check (valid_days > 0),
  active        boolean not null default true
);

create table payments (
  id                uuid primary key default gen_random_uuid(),
  customer_id       uuid not null references customers(id),
  kind              pay_kind not null,
  method            pay_method not null,
  status            pay_status not null default 'pending',
  amount            numeric(10,2) not null check (amount >= 0),
  session_id        uuid references sessions(id),
  order_id          uuid,                                  -- FK added after orders exist
  space_code        text references spaces(code),
  hours             numeric(6,2),
  offer_id          uuid references offers(id),
  provider_ref      text unique,
  shift_id          uuid,                                  -- FK added after shifts exist
  recorded_by_staff uuid references staff(id),
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);
create unique index payments_one_paid_per_session on payments (session_id) where kind = 'session' and status = 'paid';
create unique index payments_one_paid_per_order   on payments (order_id)   where kind = 'order'   and status = 'paid';

create table hour_packs (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid not null references customers(id),
  space_code    text not null references spaces(code),
  minutes_total int not null check (minutes_total > 0),
  minutes_left  int not null check (minutes_left >= 0 and minutes_left <= minutes_total),
  payment_id    uuid references payments(id),
  expires_at    timestamptz,
  created_at    timestamptz not null default now()
);

create table day_passes (
  id           uuid primary key default gen_random_uuid(),
  customer_id  uuid not null references customers(id),
  space_code   text not null references spaces(code),
  service_date date not null,
  payment_id   uuid references payments(id),
  created_at   timestamptz not null default now(),
  unique (customer_id, space_code, service_date)
);

-- ------------------------------------------------------------ shifts & cash
create table shifts (
  id            uuid primary key default gen_random_uuid(),
  staff_id      uuid not null references staff(id),
  opened_at     timestamptz not null default now(),
  closed_at     timestamptz,
  opening_cash  numeric(10,2) not null check (opening_cash >= 0),
  expected_cash numeric(10,2),
  counted_cash  numeric(10,2),
  difference    numeric(10,2)
);
create unique index shifts_one_open_per_staff on shifts (staff_id) where closed_at is null;

alter table payments add constraint payments_shift_fk foreign key (shift_id) references shifts(id);

create table cash_ledger (
  id          bigint generated always as identity primary key,
  shift_id    uuid not null references shifts(id),
  payment_id  uuid not null references payments(id),
  direction   text not null default 'in' check (direction in ('in', 'out')),
  amount      numeric(10,2) not null check (amount > 0),
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------ menu & orders
create table menu_categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  sort_order int not null default 0
);

create table menu_items (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references menu_categories(id),
  name        text not null,
  description text,
  image_url   text,
  price       numeric(10,2) not null check (price >= 0),
  active      boolean not null default true
);

create table orders (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid not null references customers(id),
  session_id     uuid references sessions(id),
  created_by_staff uuid references staff(id),
  status         order_status not null default 'new',
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  total          numeric(10,2) not null default 0,
  notes          text,
  cancel_reason  text,
  created_at     timestamptz not null default now()
);
alter table payments add constraint payments_order_fk foreign key (order_id) references orders(id);

create table order_items (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references orders(id) on delete cascade,
  item_id    uuid not null references menu_items(id),
  name       text not null,                 -- snapshot
  unit_price numeric(10,2) not null,        -- snapshot (server-side, never client supplied)
  qty        int not null check (qty > 0 and qty <= 50)
);

-- ------------------------------------------------------------ wifi
create table wifi_devices (
  id          uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers(id),
  mac         text not null unique check (mac ~* '^([0-9a-f]{2}:){5}[0-9a-f]{2}$'),
  label       text,
  created_at  timestamptz not null default now()
);

create table radius_usage (               -- fed by FreeRADIUS accounting (Start/Stop)
  id          bigint generated always as identity primary key,
  customer_id uuid references customers(id),
  mac         text not null,
  started_at  timestamptz not null,
  stopped_at  timestamptz
);
create index radius_usage_customer_idx on radius_usage (customer_id, started_at);

-- ------------------------------------------------------------ oversight (owner only)
create table audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor_uid  uuid,
  actor_role text not null,
  action     text not null,
  table_name text not null,
  row_id     text,
  old_data   jsonb,
  new_data   jsonb
);
create index audit_log_at_idx on audit_log (at desc);

create table alerts (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  kind        text not null,
  severity    text not null default 'warn' check (severity in ('info', 'warn', 'critical')),
  detail      jsonb not null default '{}'::jsonb,
  dedupe_key  text unique,
  delivered   boolean not null default false     -- flipped by the email dispatcher
);
