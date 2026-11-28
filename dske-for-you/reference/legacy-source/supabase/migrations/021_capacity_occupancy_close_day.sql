-- 021: seat capacity + live occupancy, WhatsApp number, first-visit flag, end-of-day report.
alter table spaces add column if not exists capacity int check (capacity is null or capacity > 0);   -- NULL = not limited
alter table customers add column if not exists whatsapp text check (whatsapp is null or whatsapp ~ '^01[0125][0-9]{8}$');

-- open_session now also enforces capacity (same rules as before otherwise)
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

create or replace function set_space_capacity(p_space text, p_capacity int) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 500) then raise exception 'invalid_capacity'; end if;
  update spaces set capacity = p_capacity where code = p_space;
  if not found then raise exception 'space_not_found'; end if;
end $$;

-- who is inside right now, per space (every signed-in user may see free seats; no names here)
create or replace function occupancy() returns table (space_code text, name text, capacity int, in_use int, free int)
language sql stable security definer set search_path = public, app as $$
  select s.code, s.name, s.capacity, count(x.id)::int,
         case when s.capacity is null then null else greatest(s.capacity - count(x.id)::int, 0) end
    from spaces s left join sessions x on x.space_code = s.code and x.status = 'active'
   where s.active and app.role() is not null
   group by s.code, s.name, s.capacity, s.kind
   order by s.kind, s.code
$$;

create or replace function set_customer_whatsapp(p_customer uuid, p_phone text) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if app.role() = 'customer' then
    if p_customer is distinct from app.customer_id() then raise exception 'forbidden'; end if;
  elsif not app.is_staff() then raise exception 'forbidden'; end if;
  if p_phone is not null and p_phone !~ '^01[0125][0-9]{8}$' then raise exception 'invalid_phone'; end if;
  update customers set whatsapp = p_phone where id = p_customer and deleted_at is null;
  if not found then raise exception 'customer_not_found'; end if;
end $$;

-- a customer is on their first visit while they have no session other than the one that is running
create or replace function is_first_visit(p_customer uuid) returns boolean
language sql stable security definer set search_path = public, app as $$
  select app.is_staff() and (select count(*) from sessions where customer_id = p_customer) <= 1
$$;

-- customers currently inside whose very first session is the one running (one call instead of one per row)
create or replace function first_visit_customers() returns setof uuid
language sql stable security definer set search_path = public, app as $$
  select x.customer_id from sessions x
   where app.is_staff() and x.status = 'active'
     and (select count(*) from sessions y where y.customer_id = x.customer_id) <= 1
$$;

-- End-of-day numbers for one Cairo service date (read-only; "closing the day" = reading this, then closing shifts)
create or replace function close_day(p_date date default null) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare d date := coalesce(p_date, app.service_date(app.now())); r jsonb;
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'date', d,
    'revenue', coalesce((select sum(amount) from payments where status = 'paid' and app.service_date(paid_at) = d), 0),
    'by_method', coalesce((select jsonb_object_agg(method, t) from (select method, sum(amount) t from payments where status = 'paid' and app.service_date(paid_at) = d group by method) m), '{}'::jsonb),
    'by_kind', coalesce((select jsonb_object_agg(kind, t) from (select kind, sum(amount) t from payments where status = 'paid' and app.service_date(paid_at) = d group by kind) k), '{}'::jsonb),
    'sessions_opened', (select count(*) from sessions where app.service_date(opened_at) = d),
    'sessions_still_active', (select count(*) from sessions where status = 'active'),
    'unpaid_closed_sessions', (select count(*) from sessions where status = 'closed' and payment_status = 'unpaid' and amount > 0 and app.service_date(closed_at) = d),
    'unpaid_amount', coalesce((select sum(amount) from sessions where status = 'closed' and payment_status = 'unpaid' and app.service_date(closed_at) = d), 0),
    'new_customers', (select count(*) from customers where app.service_date(created_at) = d and deleted_at is null),
    'open_shifts', (select count(*) from shifts where closed_at is null),
    'cash_in', coalesce((select sum(l.amount) from cash_ledger l where l.direction = 'in' and app.service_date(l.created_at) = d), 0),
    'cash_out', coalesce((select sum(l.amount) from cash_ledger l where l.direction = 'out' and app.service_date(l.created_at) = d), 0)
  ) into r;
  return r;
end $$;

revoke all on function set_space_capacity(text, int), occupancy(), set_customer_whatsapp(uuid, text), is_first_visit(uuid), first_visit_customers(), close_day(date) from public, anon;
grant execute on function set_space_capacity(text, int), occupancy(), set_customer_whatsapp(uuid, text), is_first_visit(uuid), first_visit_customers(), close_day(date) to authenticated;
