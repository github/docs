-- 017: found by the operating simulator — a customer who leaves without pressing "close" kept the session (and Wi-Fi) open
-- for days and was then billed for the elapsed time. Sessions older than stale_session_hours (default 12) are closed at
-- opened_at + that many hours, priced with the normal engine (day cap applies), and a warning alert is raised for the staff.
insert into app_settings(key, value) values ('stale_session_hours', '12') on conflict (key) do nothing;

create or replace function auto_close_stale_sessions() returns int
language plpgsql set search_path = public, app as $$
declare
  v_h int := greatest(app.setting_int('stale_session_hours', 12), 1);
  v_s sessions%rowtype; v_c customers%rowtype; v_at timestamptz; v_real numeric; v_billed int; v_already numeric; v_amt numeric; v_n int := 0;
  v_pass boolean;
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then raise exception 'forbidden'; end if;
  for v_s in select * from sessions where status = 'active' and opened_at <= app.now() - make_interval(hours => v_h) for update skip locked loop
    v_at := v_s.opened_at + make_interval(hours => v_h);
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

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('auto-close-stale-sessions', '*/15 * * * *', $job$select auto_close_stale_sessions()$job$);
  end if;
end $$;
