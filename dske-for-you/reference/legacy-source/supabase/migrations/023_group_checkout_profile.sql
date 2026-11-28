-- 023: group checkout, customer profile, revenue by space in the day report.

-- Pay several closed sessions in ONE step (all or nothing). Each one is a normal, audited cash payment in the open shift.
create or replace function record_cash_sales(p_sessions uuid[]) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare v_id uuid; v_c uuid; v_r jsonb; v_total numeric := 0; v_n int := 0; v_seen uuid[] := '{}';
begin
  if app.role() not in ('shift', 'admin') then raise exception 'forbidden'; end if;
  if p_sessions is null or cardinality(p_sessions) = 0 then raise exception 'nothing_selected'; end if;
  if cardinality(p_sessions) > 50 then raise exception 'too_many_items'; end if;
  foreach v_id in array p_sessions loop
    if v_id = any(v_seen) then raise exception 'duplicate_item'; end if;
    v_seen := v_seen || v_id;
    select customer_id into v_c from sessions where id = v_id;
    if v_c is null then raise exception 'session_not_found'; end if;
    v_r := record_cash_sale(v_c, 'session', v_id);
    v_total := v_total + (v_r->>'amount')::numeric; v_n := v_n + 1;
  end loop;
  return jsonb_build_object('count', v_n, 'total', v_total);
end $$;

-- One customer at a glance (staff only)
create or replace function customer_profile(p_customer uuid) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare r jsonb;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'phone', c.phone, 'whatsapp', c.whatsapp, 'email', c.email, 'customer_type', c.customer_type, 'email_confirmed', c.email_confirmed,
    'member_since', c.created_at,
    'visits', (select count(*) from sessions s where s.customer_id = c.id and s.status = 'closed'),
    'total_spent', coalesce((select sum(p.amount) from payments p where p.customer_id = c.id and p.status = 'paid'), 0),
    'avg_minutes', coalesce((select round(avg(s.billed_minutes))::int from sessions s where s.customer_id = c.id and s.status = 'closed'), 0),
    'last_visit', (select max(s.opened_at) from sessions s where s.customer_id = c.id),
    'favorite_space', (select s.space_code from sessions s where s.customer_id = c.id group by s.space_code order by count(*) desc, s.space_code limit 1),
    'prepaid_minutes', coalesce((select sum(h.minutes_left) from hour_packs h where h.customer_id = c.id and h.minutes_left > 0 and (h.expires_at is null or h.expires_at > app.now())), 0),
    'unpaid_amount', coalesce((select sum(s.amount) from sessions s where s.customer_id = c.id and s.status = 'closed' and s.payment_status = 'unpaid'), 0),
    'orders', (select count(*) from orders o where o.customer_id = c.id and o.status <> 'cancelled'),
    'active_session', exists (select 1 from sessions s where s.customer_id = c.id and s.status = 'active')
  ) into r from customers c where c.id = p_customer and c.deleted_at is null;
  if r is null then raise exception 'customer_not_found'; end if;
  return r;
end $$;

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
    'by_space', coalesce((select jsonb_object_agg(sp, t) from (select coalesce(p.space_code, (select x.space_code from sessions x where x.id = p.session_id), 'other') sp, sum(p.amount) t
                            from payments p where p.status = 'paid' and app.service_date(p.paid_at) = d group by 1) z), '{}'::jsonb),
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

revoke all on function record_cash_sales(uuid[]), customer_profile(uuid) from public, anon;
grant execute on function record_cash_sales(uuid[]), customer_profile(uuid) to authenticated;
