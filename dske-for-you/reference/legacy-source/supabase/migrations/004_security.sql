-- =====================================================================
-- 004_security.sql — RLS, grants, ghost owner, append-only audit, change alerts
-- =====================================================================

-- ------------------------------------------------------------ RLS on everything
do $$
declare t text;
begin
  foreach t in array array[
    'app_settings','customers','staff','owner_identity','spaces','pricing_rules','sessions','offers','payments',
    'hour_packs','day_passes','shifts','cash_ledger','menu_categories','menu_items','orders','order_items',
    'wifi_devices','radius_usage','audit_log','alerts'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ------------------------------------------------------------ grants (default = nothing)
revoke all on all tables in schema public from anon, authenticated, public;
revoke all on all functions in schema public from public;
revoke all on all functions in schema app from public;
grant usage on schema public, app to anon, authenticated, service_role;

-- public read (customer menu page, price list, offers)
grant select on spaces, pricing_rules, menu_categories, menu_items, offers, app_settings to anon, authenticated;

-- authenticated: reads are filtered by RLS, writes only where a policy exists
grant select on customers, staff, sessions, payments, hour_packs, day_passes, shifts, cash_ledger, orders,
                order_items, wifi_devices, radius_usage to authenticated;
grant insert, update on customers to authenticated;
grant insert, update, delete on pricing_rules, menu_categories, menu_items, offers, staff, spaces, app_settings to authenticated;
grant insert, update, delete on wifi_devices to authenticated;
grant select on audit_log, alerts to authenticated;              -- policy: owner only
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to authenticated, service_role;

-- RPC surface
grant execute on function
  open_session(uuid, text), close_session(uuid), adjust_session(uuid, timestamptz, text),
  create_payment_intent(uuid, pay_kind, uuid, uuid, text, numeric, uuid),
  record_cash_sale(uuid, pay_kind, uuid, uuid, text, numeric, uuid),
  create_order(uuid, uuid, jsonb, text), set_order_status(uuid, order_status), cancel_order(uuid, text),
  start_shift(numeric), close_shift(numeric), delete_customer(uuid, text)
to authenticated;
grant execute on function attach_provider_ref(uuid, text), confirm_online_payment(text, numeric, boolean),
                          scan_wifi_mismatch(interval) to service_role;
grant execute on function app.raise_alert(text, text, jsonb, text) to service_role;   -- cron/edge only; never exposed to API users
grant execute on function app.uid(), app.role(), app.is_staff(), app.is_admin(), app.is_owner(),
                          app.staff_id(), app.customer_id(), app.now(), app.setting_int(text, int),
                          app.service_date(timestamptz), app.round_minutes(numeric),
                          app.price_for(text, customer_type, int, numeric), app.day_pass_price(text, customer_type)
to anon, authenticated, service_role;

-- ------------------------------------------------------------ policies
-- settings / catalogue
create policy settings_read  on app_settings for select using (true);
create policy settings_write on app_settings for all using (app.is_owner()) with check (app.is_owner());
create policy spaces_read    on spaces for select using (true);
create policy spaces_write   on spaces for all using (app.is_owner()) with check (app.is_owner());
create policy pricing_read   on pricing_rules for select using (true);
create policy pricing_write  on pricing_rules for all using (app.is_admin()) with check (app.is_admin());
create policy offers_read    on offers for select using (active or app.is_staff());
create policy offers_write   on offers for all using (app.is_admin()) with check (app.is_admin());
create policy menucat_read   on menu_categories for select using (true);
create policy menucat_write  on menu_categories for all using (app.is_admin()) with check (app.is_admin());
create policy menu_read      on menu_items for select using (active or app.is_staff());
create policy menu_write     on menu_items for all using (app.is_admin()) with check (app.is_admin());

-- customers: self-register, staff read, admin add; deletion only through delete_customer()
create policy customers_read   on customers for select using (auth_user_id = app.uid() or app.is_staff());
create policy customers_insert on customers for insert
  with check (app.is_admin() or (auth_user_id = app.uid() and app.role() is null));
create policy customers_update on customers for update
  using (auth_user_id = app.uid() or app.is_admin()) with check (auth_user_id = app.uid() or app.is_admin());

-- staff: admin may read (the ghost owner is NOT in this table); only the owner manages staff
create policy staff_read  on staff for select using (app.is_admin());
create policy staff_write on staff for all using (app.is_owner()) with check (app.is_owner());

-- owner_identity: RLS on, zero policies, zero grants  => unreachable from the API

-- operational data: own rows for customers, everything for staff; no direct writes
create policy sessions_read  on sessions   for select using (customer_id = app.customer_id() or app.is_staff());
create policy payments_read  on payments   for select using (customer_id = app.customer_id() or app.is_staff());
create policy packs_read     on hour_packs for select using (customer_id = app.customer_id() or app.is_staff());
create policy passes_read    on day_passes for select using (customer_id = app.customer_id() or app.is_staff());
create policy orders_read    on orders     for select using (customer_id = app.customer_id() or app.is_staff());
create policy orderitems_read on order_items for select
  using (exists (select 1 from orders o where o.id = order_id and (o.customer_id = app.customer_id() or app.is_staff())));

create policy shifts_read on shifts for select using (app.is_admin() or staff_id = app.staff_id());
create policy ledger_read on cash_ledger for select
  using (app.is_admin() or exists (select 1 from shifts sh where sh.id = shift_id and sh.staff_id = app.staff_id()));

create policy wifi_dev_own   on wifi_devices for all
  using (customer_id = app.customer_id() or app.is_staff()) with check (customer_id = app.customer_id() or app.is_staff());
create policy radius_read    on radius_usage for select using (app.is_admin());

-- oversight: OWNER ONLY
create policy audit_owner  on audit_log for select using (app.is_owner());
create policy alerts_owner on alerts     for select using (app.is_owner());

-- ------------------------------------------------------------ column guards
-- SECURITY INVOKER on purpose: current_user is the real API role (authenticated/anon).
-- service_role (edge functions) and superuser setup scripts are NOT restricted — that is how email_confirmed gets set.
create or replace function app.customers_guard() returns trigger
language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'INSERT' then
    if app.role() is null or app.role() = 'customer' then
      new.email_confirmed := false;            -- customers can never self-confirm
      new.deleted_at := null;
    end if;
  else
    if app.role() is null or app.role() = 'customer' then
      -- self-service profile edit: identity-critical columns are frozen
      new.customer_type := old.customer_type;
      new.email_confirmed := old.email_confirmed;
      new.deleted_at := old.deleted_at;
      new.auth_user_id := old.auth_user_id;
    end if;
  end if;
  return new;
end $$;
create trigger customers_guard before insert or update on customers for each row execute function app.customers_guard();

-- ------------------------------------------------------------ audit log: append-only, owner-readable
create or replace function app.audit_row() returns trigger
language plpgsql security definer set search_path = public, app as $$
declare v_role text := app.role();
begin
  if v_role = 'owner' then return coalesce(new, old); end if;     -- ghost: the owner leaves no trace
  insert into audit_log (actor_uid, actor_role, action, table_name, row_id, old_data, new_data)
  values (app.uid(), coalesce(v_role, 'system'), tg_op, tg_table_name,
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['customers','staff','pricing_rules','menu_items','menu_categories','offers','sessions',
                           'orders','payments','shifts','cash_ledger','day_passes','hour_packs','app_settings','spaces'] loop
    execute format('create trigger audit_%1$s after insert or update or delete on %1$I for each row execute function app.audit_row()', t);
  end loop;
end $$;

create or replace function app.audit_immutable() returns trigger language plpgsql as $$
begin raise exception 'audit_log_is_append_only'; end $$;
create trigger audit_log_no_update before update or delete on audit_log for each row execute function app.audit_immutable();
create trigger audit_log_no_truncate before truncate on audit_log for each statement execute function app.audit_immutable();

-- ------------------------------------------------------------ change alerts (to the owner, never about the owner)
-- One function per table: plpgsql resolves OLD/NEW fields at run time, so a shared function would break.
create or replace function app.alert_customer_change() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if app.role() <> 'owner' and old.deleted_at is null and new.deleted_at is not null then
    perform app.raise_alert('customer_deleted', 'warn',
      jsonb_build_object('customer_id', new.id, 'by', app.uid(), 'role', app.role()));
  end if;
  return new;
end $$;

create or replace function app.alert_menu_change() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if app.role() = 'owner' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' or (old.active and not new.active) then
    perform app.raise_alert('product_removed', 'warn',
      jsonb_build_object('item_id', old.id, 'name', old.name, 'by', app.uid()));
  end if;
  return coalesce(new, old);
end $$;

create or replace function app.alert_pricing_change() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if app.role() = 'owner' then return coalesce(new, old); end if;
  perform app.raise_alert('price_changed', 'warn',
    jsonb_build_object('rule_id', old.id, 'space', old.space_code, 'old_rate', old.hourly_rate, 'old_cap', old.day_cap,
                       'new_rate', case when tg_op = 'UPDATE' then new.hourly_rate end,
                       'new_cap',  case when tg_op = 'UPDATE' then new.day_cap end, 'by', app.uid()));
  return coalesce(new, old);
end $$;

create trigger alert_customers  after update on customers for each row execute function app.alert_customer_change();
create trigger alert_menu_items after update or delete on menu_items for each row execute function app.alert_menu_change();
create trigger alert_pricing    after update or delete on pricing_rules for each row execute function app.alert_pricing_change();
