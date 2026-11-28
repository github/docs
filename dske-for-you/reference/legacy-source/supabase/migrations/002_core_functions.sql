-- =====================================================================
-- 002_core_functions.sql — identity helpers + pricing engine (single source of truth)
-- =====================================================================

-- Clock. Production = now(). Tests replace this function to control time.
create or replace function app.now() returns timestamptz
language sql stable as $$ select now() $$;

create or replace function app.setting_int(p_key text, p_default int) returns int
language sql stable as $$
  select coalesce((select value::int from app_settings where key = p_key), p_default)
$$;

create or replace function app.service_date(p_ts timestamptz) returns date
language sql immutable as $$ select (p_ts at time zone 'Africa/Cairo')::date $$;

-- ------------------------------------------------------------ identity
-- Works with Supabase (PostgREST sets request.jwt.claims) and with the test harness.
create or replace function app.uid() returns uuid
language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;

-- 'owner' | 'admin' | 'shift' | 'customer' | NULL  (SECURITY DEFINER so RLS on the lookup tables never blocks it)
create or replace function app.role() returns text
language sql stable security definer set search_path = public, app as $$
  select case
    when app.uid() is null then null
    when exists (select 1 from owner_identity where auth_user_id = app.uid()) then 'owner'
    when exists (select 1 from staff where auth_user_id = app.uid() and active) then
         (select role::text from staff where auth_user_id = app.uid() and active)
    when exists (select 1 from customers where auth_user_id = app.uid() and deleted_at is null) then 'customer'
  end
$$;

create or replace function app.is_staff() returns boolean language sql stable as $$ select app.role() in ('shift', 'admin', 'owner') $$;
create or replace function app.is_admin() returns boolean language sql stable as $$ select app.role() in ('admin', 'owner') $$;
create or replace function app.is_owner() returns boolean language sql stable as $$ select app.role() = 'owner' $$;

create or replace function app.staff_id() returns uuid
language sql stable security definer set search_path = public, app as $$
  select id from staff where auth_user_id = app.uid() and active
$$;

create or replace function app.customer_id() returns uuid
language sql stable security definer set search_path = public, app as $$
  select id from customers where auth_user_id = app.uid() and deleted_at is null
$$;

-- ------------------------------------------------------------ alerts
create or replace function app.raise_alert(p_kind text, p_severity text, p_detail jsonb, p_dedupe text default null)
returns void language plpgsql security definer set search_path = public, app as $$
begin
  insert into alerts(kind, severity, detail, dedupe_key)
  values (p_kind, p_severity, p_detail, p_dedupe)
  on conflict (dedupe_key) do nothing;
end $$;

-- ------------------------------------------------------------ pricing engine
-- Billing rounds UP to the configured increment (default 15 min). Anything > 0 bills at least one increment.
create or replace function app.round_minutes(p_minutes numeric) returns int
language plpgsql stable as $$
declare inc int := greatest(app.setting_int('billing_increment_minutes', 15), 1);
begin
  if p_minutes is null or p_minutes <= 0 then return 0; end if;
  return (ceil(p_minutes / inc) * inc)::int;
end $$;

-- price = min(hours x rate, remaining day cap).  p_already_charged = what this customer was already
-- charged on the same space on the same service date (so the cap is per DAY, not per visit).
create or replace function app.price_for(
  p_space text, p_type customer_type, p_minutes int, p_already_charged numeric default 0
) returns numeric
language plpgsql stable as $$
declare r record; raw numeric;
begin
  select * into r from pricing_rules
   where space_code = p_space and active and (customer_type = p_type or customer_type is null)
   order by customer_type nulls last limit 1;
  if not found then raise exception 'no_pricing_rule:%', p_space using errcode = 'P0001'; end if;
  if r.hourly_rate is null then raise exception 'no_hourly_rate:%', p_space using errcode = 'P0001'; end if;
  raw := r.hourly_rate * p_minutes / 60.0;
  if r.day_cap is not null then
    raw := least(raw, greatest(r.day_cap - coalesce(p_already_charged, 0), 0));
  end if;
  return round(raw, 2);
end $$;

-- Price of a full-day pass (NULL when the space/customer type has no full-day offer).
create or replace function app.day_pass_price(p_space text, p_type customer_type) returns numeric
language sql stable as $$
  select day_cap from pricing_rules
   where space_code = p_space and active and (customer_type = p_type or customer_type is null)
   order by customer_type nulls last limit 1
$$;
