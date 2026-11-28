-- 009_staff_owner_api.sql — server-side API for the staff/admin app and the ghost-owner panel.
--   whoami()                  : who am I + my open shift (every signed-in role)
--   current_shift_summary()   : live cash/sales numbers of a shift (shift: own only; admin/owner: any)
--   owner_dashboard(from,to)  : revenue, shifts, per-staff risk indicators  (OWNER ONLY)
--   ack_alerts(ids)           : owner marks alerts as seen                  (OWNER ONLY)
-- The owner is invisible: nothing here lists him, and his own actions leave no audit rows (004).

alter table alerts add column acked_at timestamptz;
create index alerts_unacked_idx on alerts (id desc) where acked_at is null;

-- ------------------------------------------------------------ one clock for reports
-- Tables that feed owner reports stamp their timestamp with app.now() (== now() in production), like sessions/shifts do.
create or replace function app.stamp_time() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'audit_log' or tg_table_name = 'alerts' then new.at := app.now();
  else new.created_at := app.now(); end if;
  return new;
end $$;
create trigger orders_stamp   before insert on orders    for each row execute function app.stamp_time();
create trigger payments_stamp before insert on payments  for each row execute function app.stamp_time();
create trigger alerts_stamp   before insert on alerts    for each row execute function app.stamp_time();
create trigger audit_stamp    before insert on audit_log for each row execute function app.stamp_time();

-- ------------------------------------------------------------ whoami
create or replace function whoami() returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare v_role text := app.role(); v_name text; v_shift uuid;
begin
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'customer' then
    select name into v_name from customers where auth_user_id = app.uid();
  elsif v_role in ('shift', 'admin') then
    select name into v_name from staff where auth_user_id = app.uid();
    select id into v_shift from shifts where staff_id = app.staff_id() and closed_at is null;
  end if;
  return jsonb_build_object('role', v_role, 'name', v_name, 'open_shift_id', v_shift);
end $$;

-- ------------------------------------------------------------ shift summary
create or replace function current_shift_summary(p_shift uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare
  v_role text := app.role(); v_sh shifts%rowtype; v_in numeric; v_out numeric; v_to timestamptz;
  v_opened int; v_closed int; v_orders int; v_online numeric; v_unpaid int;
begin
  if v_role not in ('shift', 'admin', 'owner') then raise exception 'forbidden'; end if;
  if p_shift is null then
    select * into v_sh from shifts where staff_id = app.staff_id() and closed_at is null;
  else
    select * into v_sh from shifts where id = p_shift;
    if found and v_role = 'shift' and v_sh.staff_id is distinct from app.staff_id() then raise exception 'forbidden'; end if;
  end if;
  if not found then raise exception 'no_open_shift'; end if;
  v_to := coalesce(v_sh.closed_at, app.now());

  select coalesce(sum(amount) filter (where direction = 'in'), 0), coalesce(sum(amount) filter (where direction = 'out'), 0)
    into v_in, v_out from cash_ledger where shift_id = v_sh.id;
  select count(*) into v_opened from sessions where opened_by_staff = v_sh.staff_id and opened_at between v_sh.opened_at and v_to;
  select count(*) into v_closed from sessions where closed_by_staff = v_sh.staff_id and closed_at between v_sh.opened_at and v_to;
  select count(*) into v_orders from orders where created_by_staff = v_sh.staff_id and created_at between v_sh.opened_at and v_to;
  select coalesce(sum(amount), 0) into v_online from payments
   where method = 'online' and status = 'paid' and paid_at between v_sh.opened_at and v_to;
  select count(*) into v_unpaid from sessions where status = 'closed' and payment_status = 'unpaid' and closed_at >= v_sh.opened_at;

  return jsonb_build_object(
    'shift_id', v_sh.id, 'staff_id', v_sh.staff_id, 'opened_at', v_sh.opened_at, 'closed_at', v_sh.closed_at,
    'opening_cash', v_sh.opening_cash, 'cash_in', v_in, 'cash_out', v_out, 'expected_cash', v_sh.opening_cash + v_in - v_out,
    'sessions_opened', v_opened, 'sessions_closed', v_closed, 'orders_created', v_orders,
    'online_sales_during_shift', v_online, 'unpaid_closed_sessions', v_unpaid);
end $$;

-- ------------------------------------------------------------ owner dashboard
create or replace function owner_dashboard(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare v_rev jsonb; v_tot jsonb; v_shifts jsonb; v_staff jsonb; v_open int;
begin
  if not app.is_owner() then raise exception 'forbidden'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'invalid_range'; end if;

  select coalesce(jsonb_agg(r order by r.day, r.method, r.kind), '[]') into v_rev from (
    select app.service_date(paid_at) as day, method::text, kind::text, sum(amount)::numeric(12,2) as total, count(*) as n
      from payments where status = 'paid' and app.service_date(paid_at) between p_from and p_to group by 1, 2, 3) r;

  select jsonb_build_object(
      'paid_total',   coalesce(sum(amount), 0),
      'cash_total',   coalesce(sum(amount) filter (where method = 'cash'), 0),
      'online_total', coalesce(sum(amount) filter (where method = 'online'), 0),
      'payments',     count(*))
    into v_tot from payments where status = 'paid' and app.service_date(paid_at) between p_from and p_to;

  select coalesce(jsonb_agg(x order by x.opened_at), '[]') into v_shifts from (
    select sh.id, st.name as staff, sh.opened_at, sh.closed_at, sh.opening_cash, sh.expected_cash, sh.counted_cash, sh.difference
      from shifts sh join staff st on st.id = sh.staff_id
     where app.service_date(sh.opened_at) between p_from and p_to) x;

  -- per-staff indicators: the numbers that expose tampering
  select coalesce(jsonb_agg(s order by s.score desc, s.staff), '[]') into v_staff from (
    select st.id as staff_id, st.name as staff,
      (select count(*) from orders o where o.cancelled_by_staff = st.id and o.status = 'cancelled'
          and app.service_date(o.cancelled_at) between p_from and p_to)                                                as cancellations,
      (select count(*) from alerts al where al.kind = 'session_time_adjusted' and al.detail ->> 'by' = st.auth_user_id::text
          and app.service_date(al.at) between p_from and p_to)                                                         as time_adjustments,
      (select count(*) from audit_log a where a.actor_uid = st.auth_user_id and a.table_name in ('customers', 'menu_items')
          and a.action = 'DELETE' and app.service_date(a.at) between p_from and p_to)                                  as deletions,
      (select coalesce(sum(sh.difference), 0) from shifts sh where sh.staff_id = st.id
          and app.service_date(sh.opened_at) between p_from and p_to)                                                  as cash_difference,
      (select count(*) from sessions se where se.closed_by_staff = st.id and se.payment_status = 'unpaid'
          and se.closed_at < app.now() - interval '1 hour' and app.service_date(se.closed_at) between p_from and p_to) as stale_unpaid
    from staff st) s0
    cross join lateral (select s0.staff_id, s0.staff, s0.cancellations, s0.time_adjustments, s0.deletions, s0.cash_difference, s0.stale_unpaid,
        (s0.cancellations * 2 + s0.time_adjustments * 3 + s0.deletions * 2 + s0.stale_unpaid * 2 + abs(s0.cash_difference) / 10)::numeric(10,1) as score) s;

  select count(*) into v_open from alerts where acked_at is null;
  return jsonb_build_object('from', p_from, 'to', p_to, 'totals', v_tot, 'revenue', v_rev, 'shifts', v_shifts, 'staff_risk', v_staff, 'open_alerts', v_open);
end $$;

-- ------------------------------------------------------------ acknowledge alerts
create or replace function ack_alerts(p_ids bigint[]) returns int
language plpgsql security definer set search_path = public, app as $$
declare v_n int;
begin
  if not app.is_owner() then raise exception 'forbidden'; end if;
  update alerts set acked_at = app.now() where id = any(p_ids) and acked_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ------------------------------------------------------------ grants (new functions default to PUBLIC execute — lock them down)
revoke all on function whoami(), current_shift_summary(uuid), owner_dashboard(date, date), ack_alerts(bigint[]) from public, anon;
grant execute on function whoami(), current_shift_summary(uuid), owner_dashboard(date, date), ack_alerts(bigint[]) to authenticated;
