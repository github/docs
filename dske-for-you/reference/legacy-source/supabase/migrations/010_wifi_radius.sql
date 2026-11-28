-- 010_wifi_radius.sql — Wi-Fi access follows the session.
--   * a customer registers up to 3 devices (MAC) — normally automatically from the captive-portal page
--   * radius_authorize(mac)  : FreeRADIUS asks "may this device get internet?"  -> yes only with an ACTIVE session
--   * radius_accounting(...) : Start / Interim / Stop records feed radius_usage (used by scan_wifi_mismatch for fraud alerts)
--   * radius_stale_online()  : devices still online although the session ended (the router is told to disconnect them)
-- All RADIUS functions are service_role only (called from the radius edge function, never from a browser).

create or replace function app.norm_mac(p text) returns text language sql immutable as $$
  select case when lower(regexp_replace(coalesce(p, ''), '[^0-9a-fA-F]', '', 'g')) ~ '^[0-9a-f]{12}$'
              then regexp_replace(lower(regexp_replace(p, '[^0-9a-fA-F]', '', 'g')), '(..)(?!$)', '\1:', 'g') end
$$;

-- ---------------------------------------------------------------- device registration (max 3 per customer)
create or replace function app.wifi_devices_guard() returns trigger language plpgsql security definer set search_path = public, app as $$
declare v_mac text := app.norm_mac(new.mac);
begin
  if v_mac is null then raise exception 'invalid_mac'; end if;
  new.mac := v_mac;
  if (select count(*) from wifi_devices where customer_id = new.customer_id and (tg_op = 'INSERT' or id <> new.id)) >= 3 then
    raise exception 'device_limit_reached';
  end if;
  return new;
end $$;
create trigger wifi_devices_guard before insert or update of mac on wifi_devices for each row execute function app.wifi_devices_guard();

-- Customer-facing helper: the captive-portal page passes the device MAC; idempotent for the same customer.
create or replace function register_my_device(p_mac text, p_label text default null) returns text
language plpgsql security definer set search_path = public, app as $$
declare v_mac text := app.norm_mac(p_mac); v_c uuid := app.customer_id(); v_owner uuid;
begin
  if v_c is null then raise exception 'not_authenticated'; end if;
  if v_mac is null then raise exception 'invalid_mac'; end if;
  select customer_id into v_owner from wifi_devices where mac = v_mac;
  if found then
    if v_owner <> v_c then raise exception 'device_belongs_to_another_customer'; end if;
    return v_mac;                                       -- already linked
  end if;
  insert into wifi_devices (customer_id, mac, label) values (v_c, v_mac, left(p_label, 40));
  return v_mac;
end $$;
revoke all on function register_my_device(text, text) from public, anon;
grant execute on function register_my_device(text, text) to authenticated;

-- ---------------------------------------------------------------- authorize
-- Re-authentication interval: the router asks again every Session-Timeout seconds, which bounds how long
-- internet survives after a session is closed (the disconnect list below shortens it further).
create or replace function radius_authorize(p_mac text) returns jsonb
language plpgsql security definer set search_path = public, app as $$
declare v_mac text := app.norm_mac(p_mac); v_dev wifi_devices%rowtype; v_s sessions%rowtype; v_t int := app.setting_int('wifi_reauth_seconds', 900);
begin
  if v_mac is null then return jsonb_build_object('accept', false, 'reason', 'invalid_mac'); end if;
  select * into v_dev from wifi_devices where mac = v_mac;
  if not found then return jsonb_build_object('accept', false, 'reason', 'unknown_device'); end if;
  if not exists (select 1 from customers where id = v_dev.customer_id and deleted_at is null and email_confirmed) then
    return jsonb_build_object('accept', false, 'reason', 'customer_inactive');
  end if;
  select * into v_s from sessions where customer_id = v_dev.customer_id and status = 'active';
  if not found then return jsonb_build_object('accept', false, 'reason', 'no_active_session', 'customer_id', v_dev.customer_id); end if;
  return jsonb_build_object('accept', true, 'customer_id', v_dev.customer_id, 'session_id', v_s.id, 'timeout_seconds', v_t);
end $$;

-- ---------------------------------------------------------------- accounting
create or replace function radius_accounting(p_mac text, p_status text, p_at timestamptz default null) returns text
language plpgsql security definer set search_path = public, app as $$
declare v_mac text := app.norm_mac(p_mac); v_at timestamptz := coalesce(p_at, app.now()); v_c uuid; v_open bigint;
begin
  if v_mac is null then raise exception 'invalid_mac'; end if;
  if lower(p_status) not in ('start', 'interim-update', 'interim', 'stop') then raise exception 'invalid_status'; end if;
  select customer_id into v_c from wifi_devices where mac = v_mac;
  select id into v_open from radius_usage where mac = v_mac and stopped_at is null order by started_at desc limit 1;

  if lower(p_status) = 'stop' then
    if v_open is null then return 'ignored_no_open_usage'; end if;
    update radius_usage set stopped_at = greatest(v_at, started_at) where id = v_open;
    return 'stopped';
  end if;
  if v_open is not null then return 'already_open'; end if;               -- duplicate Start / Interim: idempotent
  insert into radius_usage (customer_id, mac, started_at) values (v_c, v_mac, v_at);
  return 'started';
end $$;

-- ---------------------------------------------------------------- disconnect list
create or replace function radius_stale_online() returns table (mac text, customer_id uuid, started_at timestamptz)
language sql stable security definer set search_path = public, app as $$
  select u.mac, u.customer_id, u.started_at from radius_usage u
   where u.stopped_at is null
     and not exists (select 1 from sessions s where s.customer_id = u.customer_id and s.status = 'active')
$$;

-- The router confirmed the disconnect (or the device vanished): close the usage row.
create or replace function radius_force_stop(p_mac text) returns int
language plpgsql security definer set search_path = public, app as $$
declare v_n int;
begin
  update radius_usage set stopped_at = greatest(app.now(), started_at) where mac = app.norm_mac(p_mac) and stopped_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function radius_authorize(text), radius_accounting(text, text, timestamptz), radius_stale_online(), radius_force_stop(text) from public, anon, authenticated;
grant execute on function radius_authorize(text), radius_accounting(text, text, timestamptz), radius_stale_online(), radius_force_stop(text) to service_role;
revoke all on function app.norm_mac(text) from public;
grant execute on function app.norm_mac(text) to anon, authenticated, service_role;

insert into app_settings (key, value) values ('wifi_reauth_seconds', '900') on conflict (key) do nothing;
