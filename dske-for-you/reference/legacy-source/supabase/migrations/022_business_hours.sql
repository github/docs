-- 022: working hours. Daily 08:30–23:00 (Cairo), Fridays 16:00–23:00. Sessions can only be opened inside the hours (admin/owner may
-- override), and sessions still running at closing time are closed automatically AT closing time (not billed past it).
create table if not exists business_hours (
  dow    int primary key check (dow between 0 and 6),          -- 0 = Sunday … 5 = Friday … 6 = Saturday (Postgres extract(dow))
  opens  time,
  closes time,
  check ((opens is null) = (closes is null) and (opens is null or opens < closes))   -- both NULL = closed all day
);
insert into business_hours (dow, opens, closes) values (0,'08:30','23:00'),(1,'08:30','23:00'),(2,'08:30','23:00'),(3,'08:30','23:00'),(4,'08:30','23:00'),(5,'16:00','23:00'),(6,'08:30','23:00')
on conflict (dow) do nothing;
alter table business_hours enable row level security;
create policy business_hours_read on business_hours for select using (true);
grant select on business_hours to anon, authenticated, service_role;

-- is the place open at this instant (Cairo wall clock)?
create or replace function app.is_open(p_ts timestamptz) returns boolean
language sql stable as $$
  select coalesce((select (p_ts at time zone 'Africa/Cairo')::time >= h.opens and (p_ts at time zone 'Africa/Cairo')::time < h.closes
                     from business_hours h where h.dow = extract(dow from (p_ts at time zone 'Africa/Cairo'))::int and h.opens is not null), false)
$$;

-- closing instant of the service day that contains p_ts (NULL when that day is a closed day)
create or replace function app.closing_at(p_ts timestamptz) returns timestamptz
language sql stable as $$
  select (((p_ts at time zone 'Africa/Cairo')::date + h.closes) at time zone 'Africa/Cairo')
    from business_hours h where h.dow = extract(dow from (p_ts at time zone 'Africa/Cairo'))::int and h.closes is not null
$$;

-- when an unattended session must end: closing time of its day, but never later than stale_session_hours after it opened
create or replace function app.session_deadline(p_opened timestamptz) returns timestamptz
language sql stable as $$
  select least(p_opened + make_interval(hours => greatest(app.setting_int('stale_session_hours', 12), 1)),
               coalesce(case when app.closing_at(p_opened) > p_opened then app.closing_at(p_opened) end, 'infinity'::timestamptz))
$$;

create or replace function business_status() returns jsonb
language sql stable security definer set search_path = public, app as $$
  select jsonb_build_object('open', app.is_open(app.now()), 'closing_at', case when app.is_open(app.now()) then app.closing_at(app.now()) end)
   where app.role() is not null
$$;

create or replace function set_business_hours(p_dow int, p_opens time, p_closes time) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_dow is null or p_dow not between 0 and 6 then raise exception 'invalid_day'; end if;
  if (p_opens is null) <> (p_closes is null) or (p_opens is not null and p_opens >= p_closes) then raise exception 'invalid_hours'; end if;
  update business_hours set opens = p_opens, closes = p_closes where dow = p_dow;
end $$;
revoke all on function business_status(), set_business_hours(int, time, time) from public, anon;
grant execute on function business_status(), set_business_hours(int, time, time) to authenticated;

create or replace function open_session(p_customer uuid, p_space text) returns uuid
language plpgsql security definer set search_path = public, app as $$
declare
  v_role text := app.role();
  v_c customers%rowtype;
  v_sp spaces%rowtype;
  v_id uuid;
begin
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'customer' then
    if p_customer is distinct from app.customer_id() then raise exception 'forbidden'; end if;
  elsif v_role = 'shift' then
    perform app.require_open_shift_if_shift_role();
  elsif v_role not in ('admin', 'owner') then
    raise exception 'forbidden';
  end if;

  select * into v_c from customers where id = p_customer and deleted_at is null;
  if not found then raise exception 'customer_not_found'; end if;
  if not v_c.email_confirmed then raise exception 'email_not_confirmed'; end if;

  select * into v_sp from spaces where code = p_space and active;
  if not found then raise exception 'space_not_found'; end if;
  -- working hours: only the admin/owner may open a session while the space is closed
  if v_role not in ('admin', 'owner') and not app.is_open(app.now()) then raise exception 'outside_hours'; end if;
  -- capacity: serialise concurrent openings of the same space, then refuse when every seat is taken
  perform pg_advisory_xact_lock(hashtext('capacity:' || p_space));
  if v_sp.capacity is not null and (select count(*) from sessions where space_code = p_space and status = 'active') >= v_sp.capacity then
    raise exception 'space_full';
  end if;

  -- classroom is sold through offers only: needs prepaid minutes
  if v_sp.kind = 'classroom' and not exists (
       select 1 from hour_packs where customer_id = p_customer and space_code = p_space
          and minutes_left > 0 and (expires_at is null or expires_at > app.now())) then
    raise exception 'classroom_requires_offer';
  end if;

  begin
    insert into sessions (customer_id, space_code, opened_by_staff, opened_at)
    values (p_customer, p_space, app.staff_id(), app.now())
    returning id into v_id;
  exception when unique_violation then
    raise exception 'customer_already_has_active_session';
  end;
  return v_id;
end $$;

-- the sweeper now ends sessions at closing time (or after stale_session_hours, whichever comes first)
create or replace function auto_close_stale_sessions() returns int
language plpgsql set search_path = public, app as $$
declare
  v_s sessions%rowtype; v_c customers%rowtype; v_at timestamptz; v_real numeric; v_billed int; v_already numeric; v_amt numeric; v_n int := 0;
  v_pass boolean;
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then raise exception 'forbidden'; end if;
  for v_s in select * from sessions where status = 'active' and app.session_deadline(opened_at) <= app.now() for update skip locked loop
    v_at := app.session_deadline(v_s.opened_at);
    select * into v_c from customers where id = v_s.customer_id;
    v_real := extract(epoch from (v_at - v_s.opened_at)) / 60.0;
    v_billed := app.round_minutes(v_real);
    select exists (select 1 from day_passes where customer_id = v_s.customer_id and space_code = v_s.space_code
                    and service_date = app.service_date(v_s.opened_at)) into v_pass;
    select coalesce(sum(amount), 0) into v_already from sessions
     where customer_id = v_s.customer_id and space_code = v_s.space_code and status = 'closed'
       and app.service_date(opened_at) = app.service_date(v_s.opened_at);
    v_amt := 0;
    if not v_pass then
      begin v_amt := app.price_for(v_s.space_code, v_c.customer_type, v_billed, v_already);
      exception when others then v_amt := 0; end;
    end if;
    update sessions set status = 'closed', closed_at = v_at, real_minutes = round(v_real, 2), billed_minutes = v_billed,
           amount = v_amt, payment_status = case when v_amt = 0 then 'free' else 'unpaid' end
     where id = v_s.id;
    perform app.raise_alert('stale_session_closed', 'warn',
      jsonb_build_object('session_id', v_s.id, 'customer_id', v_s.customer_id, 'closed_at', v_at, 'amount', v_amt),
      'stale:' || v_s.id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function auto_close_stale_sessions() from public, anon, authenticated;
grant execute on function auto_close_stale_sessions() to service_role;
