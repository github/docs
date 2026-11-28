-- =====================================================================
-- 003_business_functions.sql — sessions, billing, payments, cash, orders, shifts, wifi reconciliation
-- Every write path goes through these SECURITY DEFINER functions; tables have no direct write policies.
-- =====================================================================
alter table orders add column cancelled_by_staff uuid references staff(id);
alter table orders add column cancelled_at timestamptz;

-- ------------------------------------------------------------ guards
create or replace function app.require_open_shift_if_shift_role() returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if app.role() = 'shift'
     and not exists (select 1 from shifts where staff_id = app.staff_id() and closed_at is null) then
    raise exception 'no_open_shift';
  end if;
end $$;

-- ------------------------------------------------------------ packs
create or replace function app.consume_packs(p_customer uuid, p_space text, p_minutes int, p_at timestamptz)
returns int language plpgsql security definer set search_path = public, app as $$
declare rec record; take int; used int := 0;
begin
  for rec in
    select id, minutes_left from hour_packs
     where customer_id = p_customer and space_code = p_space and minutes_left > 0
       and (expires_at is null or expires_at > p_at)
     order by expires_at nulls last, created_at
     for update
  loop
    exit when used >= p_minutes;
    take := least(rec.minutes_left, p_minutes - used);
    update hour_packs set minutes_left = minutes_left - take where id = rec.id;
    used := used + take;
  end loop;
  return used;
end $$;

-- ------------------------------------------------------------ sessions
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

create or replace function close_session(p_session uuid) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare
  v_role text := app.role();
  v_s sessions%rowtype;
  v_c customers%rowtype;
  v_now timestamptz := app.now();
  v_real numeric; v_billed int; v_pack int := 0; v_rem int; v_already numeric; v_amt numeric := 0;
  v_svc date; v_pass boolean; v_has_rate boolean;
begin
  if v_role is null then raise exception 'not_authenticated'; end if;
  select * into v_s from sessions where id = p_session for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_s.status <> 'active' then raise exception 'session_not_active'; end if;

  if v_role = 'customer' then
    if v_s.customer_id is distinct from app.customer_id() then raise exception 'forbidden'; end if;
  else
    perform app.require_open_shift_if_shift_role();
  end if;

  select * into v_c from customers where id = v_s.customer_id;
  v_real   := extract(epoch from (v_now - v_s.opened_at)) / 60.0;
  v_billed := app.round_minutes(v_real);
  v_svc    := app.service_date(v_s.opened_at);

  select exists (select 1 from day_passes
                  where customer_id = v_s.customer_id and space_code = v_s.space_code and service_date = v_svc)
    into v_pass;

  if v_pass then
    v_rem := 0;                                   -- fully covered by the day pass
  else
    v_pack := app.consume_packs(v_s.customer_id, v_s.space_code, v_billed, v_now);
    v_rem  := v_billed - v_pack;
  end if;

  if v_rem > 0 then
    select exists (select 1 from pricing_rules
                    where space_code = v_s.space_code and active and hourly_rate is not null
                      and (customer_type = v_c.customer_type or customer_type is null)) into v_has_rate;
    if v_has_rate then
      select coalesce(sum(amount), 0) into v_already from sessions
       where customer_id = v_s.customer_id and space_code = v_s.space_code
         and status = 'closed' and app.service_date(opened_at) = v_svc;
      v_amt := app.price_for(v_s.space_code, v_c.customer_type, v_rem, v_already);
    else
      v_amt := 0;
      perform app.raise_alert('classroom_overrun', 'info',
        jsonb_build_object('session_id', v_s.id, 'customer_id', v_s.customer_id, 'uncovered_minutes', v_rem),
        'overrun:' || v_s.id);
    end if;
  end if;

  update sessions set
    closed_at = v_now, status = 'closed', closed_by_staff = app.staff_id(),
    real_minutes = round(v_real, 2), billed_minutes = v_billed, pack_minutes_used = v_pack,
    amount = v_amt, payment_status = case when v_amt = 0 then 'free' else 'unpaid' end
  where id = v_s.id;

  return jsonb_build_object('session_id', v_s.id, 'real_minutes', round(v_real, 2), 'billed_minutes', v_billed,
                            'covered_by_pack', v_pack, 'day_pass', v_pass, 'amount', v_amt);
end $$;

-- Admin-only correction of a closed, unpaid, pack-free session. Always audited (trigger) + alerts the owner.
create or replace function adjust_session(p_session uuid, p_new_closed_at timestamptz, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare
  v_s sessions%rowtype; v_c customers%rowtype; v_real numeric; v_billed int; v_already numeric; v_amt numeric;
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_reason is null or length(trim(p_reason)) < 5 then raise exception 'reason_required'; end if;
  select * into v_s from sessions where id = p_session for update;
  if not found then raise exception 'session_not_found'; end if;
  if v_s.status <> 'closed' then raise exception 'session_not_closed'; end if;
  if v_s.payment_status = 'paid' then raise exception 'session_already_paid'; end if;
  if v_s.pack_minutes_used > 0 then raise exception 'session_used_prepaid_minutes'; end if;
  if p_new_closed_at <= v_s.opened_at then raise exception 'invalid_time'; end if;

  select * into v_c from customers where id = v_s.customer_id;
  v_real := extract(epoch from (p_new_closed_at - v_s.opened_at)) / 60.0;
  v_billed := app.round_minutes(v_real);
  select coalesce(sum(amount), 0) into v_already from sessions
   where customer_id = v_s.customer_id and space_code = v_s.space_code and status = 'closed'
     and app.service_date(opened_at) = app.service_date(v_s.opened_at) and id <> v_s.id;
  v_amt := app.price_for(v_s.space_code, v_c.customer_type, v_billed, v_already);

  update sessions set closed_at = p_new_closed_at, real_minutes = round(v_real, 2), billed_minutes = v_billed,
         amount = v_amt, payment_status = case when v_amt = 0 then 'free' else 'unpaid' end
   where id = v_s.id;

  if app.role() <> 'owner' then
    perform app.raise_alert('session_time_adjusted', 'warn',
      jsonb_build_object('session_id', v_s.id, 'by', app.uid(), 'old_amount', v_s.amount, 'new_amount', v_amt, 'reason', p_reason));
  end if;
  return jsonb_build_object('session_id', v_s.id, 'billed_minutes', v_billed, 'amount', v_amt);
end $$;

-- ------------------------------------------------------------ payments
create or replace function app.new_payment(
  p_customer uuid, p_kind pay_kind, p_method pay_method,
  p_session uuid, p_order uuid, p_space text, p_hours numeric, p_offer uuid
) returns payments
language plpgsql security definer set search_path = public, app as $$
declare
  v_c customers%rowtype; v_s sessions%rowtype; v_o orders%rowtype; v_of offers%rowtype;
  v_amt numeric; v_row payments%rowtype; v_cap numeric;
begin
  select * into v_c from customers where id = p_customer and deleted_at is null;
  if not found then raise exception 'customer_not_found'; end if;

  if p_kind = 'session' then
    select * into v_s from sessions where id = p_session for update;
    if not found or v_s.customer_id <> p_customer then raise exception 'session_not_found'; end if;
    if v_s.status <> 'closed' then raise exception 'session_not_closed'; end if;
    if v_s.payment_status <> 'unpaid' then raise exception 'session_not_payable'; end if;
    v_amt := v_s.amount;
  elsif p_kind = 'order' then
    select * into v_o from orders where id = p_order for update;
    if not found or v_o.customer_id <> p_customer then raise exception 'order_not_found'; end if;
    if v_o.status = 'cancelled' then raise exception 'order_cancelled'; end if;
    if v_o.payment_status <> 'unpaid' then raise exception 'order_not_payable'; end if;
    v_amt := v_o.total;
  elsif p_kind = 'hours' then
    if p_hours is null or p_hours < 0.25 or p_hours > 24 or (p_hours * 4) <> trunc(p_hours * 4) then
      raise exception 'invalid_hours';
    end if;
    perform 1 from spaces where code = p_space and active and kind in ('floor', 'room');
    if not found then raise exception 'space_not_found'; end if;
    v_amt := app.price_for(p_space, v_c.customer_type, (p_hours * 60)::int, 0);
  elsif p_kind = 'day_pass' then
    v_cap := app.day_pass_price(p_space, v_c.customer_type);
    if v_cap is null then raise exception 'no_day_pass_for_this_space'; end if;
    if exists (select 1 from day_passes where customer_id = p_customer and space_code = p_space
                  and service_date = app.service_date(app.now())) then
      raise exception 'day_pass_already_bought';
    end if;
    v_amt := v_cap;
  elsif p_kind = 'offer' then
    select * into v_of from offers where id = p_offer and active;
    if not found then raise exception 'offer_not_found'; end if;
    v_amt := v_of.price;
  end if;

  insert into payments (customer_id, kind, method, status, amount, session_id, order_id, space_code, hours, offer_id)
  values (p_customer, p_kind, p_method, 'pending', v_amt, p_session, p_order,
          case when p_kind in ('hours', 'day_pass') then p_space when p_kind = 'offer' then v_of.space_code end,
          case when p_kind = 'hours' then p_hours end, p_offer)
  returning * into v_row;
  return v_row;
end $$;

create or replace function app.fulfill_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = public, app as $$
declare p payments%rowtype; o offers%rowtype;
begin
  select * into p from payments where id = p_payment;
  if p.status <> 'paid' then raise exception 'payment_not_paid'; end if;
  if p.kind = 'session' then
    update sessions set payment_status = 'paid' where id = p.session_id;
  elsif p.kind = 'order' then
    update orders set payment_status = 'paid' where id = p.order_id;
  elsif p.kind = 'hours' then
    insert into hour_packs (customer_id, space_code, minutes_total, minutes_left, payment_id)
    values (p.customer_id, p.space_code, (p.hours * 60)::int, (p.hours * 60)::int, p.id);
  elsif p.kind = 'day_pass' then
    insert into day_passes (customer_id, space_code, service_date, payment_id)
    values (p.customer_id, p.space_code, app.service_date(app.now()), p.id);
  elsif p.kind = 'offer' then
    select * into o from offers where id = p.offer_id;
    insert into hour_packs (customer_id, space_code, minutes_total, minutes_left, payment_id, expires_at)
    values (p.customer_id, o.space_code, o.minutes, o.minutes, p.id, app.now() + make_interval(days => o.valid_days));
  end if;
end $$;

-- Customer (own) or staff creates an ONLINE payment. Amount is always computed server-side.
create or replace function create_payment_intent(
  p_customer uuid, p_kind pay_kind, p_session uuid default null, p_order uuid default null,
  p_space text default null, p_hours numeric default null, p_offer uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare v_role text := app.role(); v_p payments%rowtype;
begin
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'customer' and p_customer is distinct from app.customer_id() then raise exception 'forbidden'; end if;
  v_p := app.new_payment(p_customer, p_kind, 'online', p_session, p_order, p_space, p_hours, p_offer);
  return jsonb_build_object('payment_id', v_p.id, 'amount', v_p.amount);
end $$;

-- Cash at the counter: staff only, always attached to an open shift and written to the cash ledger.
create or replace function record_cash_sale(
  p_customer uuid, p_kind pay_kind, p_session uuid default null, p_order uuid default null,
  p_space text default null, p_hours numeric default null, p_offer uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare v_shift shifts%rowtype; v_p payments%rowtype;
begin
  if app.role() not in ('shift', 'admin') then raise exception 'forbidden'; end if;
  select * into v_shift from shifts where staff_id = app.staff_id() and closed_at is null;
  if not found then raise exception 'no_open_shift'; end if;

  v_p := app.new_payment(p_customer, p_kind, 'cash', p_session, p_order, p_space, p_hours, p_offer);
  update payments set status = 'paid', paid_at = app.now(), shift_id = v_shift.id, recorded_by_staff = v_shift.staff_id
   where id = v_p.id;
  insert into cash_ledger (shift_id, payment_id, direction, amount, created_at)
  values (v_shift.id, v_p.id, 'in', v_p.amount, app.now());
  perform app.fulfill_payment(v_p.id);
  return jsonb_build_object('payment_id', v_p.id, 'amount', v_p.amount, 'shift_id', v_shift.id);
end $$;

-- service_role only (edge function): link the Paymob order id to our payment row.
create or replace function attach_provider_ref(p_payment uuid, p_ref text) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  update payments set provider_ref = p_ref where id = p_payment and method = 'online' and status = 'pending';
  if not found then raise exception 'payment_not_pending'; end if;
end $$;

-- service_role only: idempotent webhook confirmation. Amount must match what WE computed.
create or replace function confirm_online_payment(p_provider_ref text, p_amount numeric, p_success boolean) returns text
language plpgsql security definer set search_path = public, app as $$
declare p payments%rowtype;
begin
  select * into p from payments where provider_ref = p_provider_ref for update;
  if not found then
    perform app.raise_alert('payment_unknown_ref', 'critical', jsonb_build_object('provider_ref', p_provider_ref, 'amount', p_amount));
    return 'unknown_ref';
  end if;
  if p.status = 'paid' then return 'already_paid'; end if;
  if not p_success then
    update payments set status = 'failed' where id = p.id;
    return 'failed';
  end if;
  if round(p_amount, 2) <> p.amount then
    perform app.raise_alert('payment_amount_mismatch', 'critical',
      jsonb_build_object('payment_id', p.id, 'expected', p.amount, 'received', p_amount), 'amt:' || p.id);
    return 'amount_mismatch';
  end if;
  update payments set status = 'paid', paid_at = app.now() where id = p.id;
  perform app.fulfill_payment(p.id);
  return 'paid';
end $$;

-- ------------------------------------------------------------ orders
create or replace function create_order(p_customer uuid, p_session uuid, p_items jsonb, p_notes text default null)
returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare
  v_role text := app.role(); v_id uuid; v_total numeric := 0; v_it record; v_mi menu_items%rowtype;
begin
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'customer' then
    if p_customer is distinct from app.customer_id() then raise exception 'forbidden'; end if;
  else
    perform app.require_open_shift_if_shift_role();
  end if;
  perform 1 from customers where id = p_customer and deleted_at is null;
  if not found then raise exception 'customer_not_found'; end if;
  if p_session is not null then
    perform 1 from sessions where id = p_session and customer_id = p_customer and status = 'active';
    if not found then raise exception 'session_not_active'; end if;
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_order';
  end if;

  insert into orders (customer_id, session_id, created_by_staff, notes)
  values (p_customer, p_session, app.staff_id(), p_notes) returning id into v_id;

  for v_it in
    select (e ->> 'item_id')::uuid as item_id, sum((e ->> 'qty')::int) as qty
      from jsonb_array_elements(p_items) e group by 1
  loop
    select * into v_mi from menu_items where id = v_it.item_id and active;
    if not found then raise exception 'menu_item_unavailable'; end if;
    if v_it.qty < 1 or v_it.qty > 50 then raise exception 'invalid_qty'; end if;
    insert into order_items (order_id, item_id, name, unit_price, qty)
    values (v_id, v_mi.id, v_mi.name, v_mi.price, v_it.qty);
    v_total := v_total + v_mi.price * v_it.qty;
  end loop;

  update orders set total = v_total where id = v_id;
  return jsonb_build_object('order_id', v_id, 'total', v_total);
end $$;

create or replace function set_order_status(p_order uuid, p_status order_status) returns void
language plpgsql security definer set search_path = public, app as $$
declare v_o orders%rowtype; v_seq text[] := array['new', 'preparing', 'ready', 'delivered'];
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  perform app.require_open_shift_if_shift_role();
  if p_status = 'cancelled' then raise exception 'use_cancel_order'; end if;
  select * into v_o from orders where id = p_order for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_o.status = 'cancelled' then raise exception 'order_cancelled'; end if;
  if array_position(v_seq, p_status::text) <> array_position(v_seq, v_o.status::text) + 1 then
    raise exception 'invalid_transition';
  end if;
  update orders set status = p_status where id = p_order;
end $$;

create or replace function cancel_order(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, app as $$
declare v_o orders%rowtype; v_role text := app.role(); v_count int;
begin
  if v_role is null then raise exception 'not_authenticated'; end if;
  select * into v_o from orders where id = p_order for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_role = 'customer' then
    if v_o.customer_id is distinct from app.customer_id() or v_o.status <> 'new' then raise exception 'forbidden'; end if;
  else
    perform app.require_open_shift_if_shift_role();
    if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  end if;
  if v_o.payment_status = 'paid' then raise exception 'order_already_paid'; end if;
  if v_o.status in ('delivered', 'cancelled') then raise exception 'invalid_transition'; end if;

  update orders set status = 'cancelled', cancel_reason = p_reason, cancelled_by_staff = app.staff_id(), cancelled_at = app.now()
   where id = p_order;

  if app.staff_id() is not null and v_role <> 'owner' then
    select count(*) into v_count from orders
     where cancelled_by_staff = app.staff_id() and status = 'cancelled' and cancelled_at > app.now() - interval '24 hours';
    if v_count >= app.setting_int('cancel_alert_threshold', 3) then
      perform app.raise_alert('repeated_cancellations', 'warn',
        jsonb_build_object('staff_id', app.staff_id(), 'count_24h', v_count),
        'cancel:' || app.staff_id() || ':' || v_count);
    end if;
  end if;
end $$;

-- ------------------------------------------------------------ shifts
create or replace function start_shift(p_opening_cash numeric) returns uuid
language plpgsql security definer set search_path = public, app as $$
declare v_id uuid;
begin
  if app.role() not in ('shift', 'admin') then raise exception 'forbidden'; end if;
  begin
    insert into shifts (staff_id, opened_at, opening_cash) values (app.staff_id(), app.now(), p_opening_cash)
    returning id into v_id;
  exception when unique_violation then raise exception 'shift_already_open';
  end;
  return v_id;
end $$;

create or replace function close_shift(p_counted_cash numeric) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare
  v_sh shifts%rowtype; v_in numeric; v_out numeric; v_exp numeric; v_diff numeric; v_unpaid int;
begin
  if app.role() not in ('shift', 'admin') then raise exception 'forbidden'; end if;
  select * into v_sh from shifts where staff_id = app.staff_id() and closed_at is null for update;
  if not found then raise exception 'no_open_shift'; end if;
  if p_counted_cash is null or p_counted_cash < 0 then raise exception 'invalid_count'; end if;

  select coalesce(sum(amount) filter (where direction = 'in'), 0), coalesce(sum(amount) filter (where direction = 'out'), 0)
    into v_in, v_out from cash_ledger where shift_id = v_sh.id;
  v_exp  := v_sh.opening_cash + v_in - v_out;
  v_diff := p_counted_cash - v_exp;

  update shifts set closed_at = app.now(), expected_cash = v_exp, counted_cash = p_counted_cash, difference = v_diff
   where id = v_sh.id;

  if v_diff <> 0 then
    perform app.raise_alert('cash_mismatch', case when abs(v_diff) >= 20 then 'critical' else 'warn' end,
      jsonb_build_object('shift_id', v_sh.id, 'staff_id', v_sh.staff_id, 'expected', v_exp, 'counted', p_counted_cash, 'difference', v_diff),
      'shift:' || v_sh.id);
  end if;

  select count(*) into v_unpaid from sessions
   where status = 'closed' and payment_status = 'unpaid' and closed_at >= v_sh.opened_at;
  if v_unpaid > 0 then
    perform app.raise_alert('unpaid_sessions', 'warn',
      jsonb_build_object('shift_id', v_sh.id, 'staff_id', v_sh.staff_id, 'count', v_unpaid), 'unpaid:' || v_sh.id);
  end if;

  return jsonb_build_object('shift_id', v_sh.id, 'expected', v_exp, 'counted', p_counted_cash, 'difference', v_diff,
                            'unpaid_sessions', v_unpaid);
end $$;

-- ------------------------------------------------------------ customers (admin)
create or replace function delete_customer(p_customer uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  if exists (select 1 from sessions where customer_id = p_customer and status = 'active') then
    raise exception 'customer_has_active_session';
  end if;
  update customers set deleted_at = app.now() where id = p_customer and deleted_at is null;
  if not found then raise exception 'customer_not_found'; end if;
end $$;

-- ------------------------------------------------------------ wifi reconciliation (cron / edge function)
-- 1) customer still online AFTER the session was closed   2) wifi usage with no matching session
create or replace function scan_wifi_mismatch(p_since interval default interval '1 day') returns int
language plpgsql set search_path = public, app as $$   -- SECURITY INVOKER: current_user is the real caller
declare
  v_tol int := app.setting_int('wifi_tolerance_minutes', 10);
  v_now timestamptz := app.now();
  v_s record; v_u record; v_next timestamptz; v_after numeric; v_n int := 0;
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then raise exception 'forbidden'; end if;

  for v_s in select * from sessions where status = 'closed' and closed_at >= v_now - p_since loop
    select min(opened_at) into v_next from sessions where customer_id = v_s.customer_id and opened_at > v_s.closed_at;
    select coalesce(max(sec), 0) / 60.0 into v_after from (
      select sum(extract(epoch from
               greatest(least(coalesce(stopped_at, v_now), coalesce(v_next, v_now), v_now) - greatest(started_at, v_s.closed_at), interval '0'))) as sec
        from radius_usage where customer_id = v_s.customer_id group by mac) t;
    if v_after > v_tol then
      perform app.raise_alert('wifi_after_session_closed', 'critical',
        jsonb_build_object('session_id', v_s.id, 'customer_id', v_s.customer_id, 'minutes_online_after_close', round(v_after, 1),
                           'closed_by_staff', v_s.closed_by_staff), 'wifi_after:' || v_s.id);
      v_n := v_n + 1;
    end if;
  end loop;

  for v_u in select * from radius_usage
              where customer_id is not null and started_at >= v_now - p_since
                and coalesce(stopped_at, v_now) - started_at > make_interval(mins => v_tol) loop
    if not exists (select 1 from sessions s where s.customer_id = v_u.customer_id
                    and v_u.started_at >= s.opened_at - make_interval(mins => v_tol)
                    and v_u.started_at <= coalesce(s.closed_at, 'infinity'::timestamptz)) then
      perform app.raise_alert('wifi_without_session', 'critical',
        jsonb_build_object('radius_id', v_u.id, 'customer_id', v_u.customer_id, 'mac', v_u.mac), 'wifi_nosess:' || v_u.id);
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
