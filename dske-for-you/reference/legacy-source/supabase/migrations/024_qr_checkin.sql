-- 024: QR check-in. A confirmed customer shows a personal QR code at the desk; staff scan it and the customer is identified
-- (name, type, active session, first visit) without typing a phone number. Code format:  WS1.<customer uuid>.<6 hex checksum>
-- The checksum only catches misreads. The code is useless without a staff login: every action it leads to is a normal,
-- permission-checked staff call (open_session needs an open shift, etc.).
create or replace function app.checkin_checksum(p_id uuid) returns text
language sql immutable as $$ select substr(encode(sha256(convert_to('ws1:' || p_id::text, 'utf8')), 'hex'), 1, 6) $$;

create or replace function my_checkin_code() returns text
language plpgsql stable security definer set search_path = public, app as $$
declare v_id uuid := app.customer_id();
begin
  if v_id is null then raise exception 'forbidden'; end if;
  return 'WS1.' || v_id::text || '.' || app.checkin_checksum(v_id);
end $$;

create or replace function customer_by_code(p_code text) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare v_id uuid; v_parts text[]; v_r jsonb;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  v_parts := regexp_match(coalesce(trim(p_code), ''), '^WS1\.([0-9a-fA-F-]{36})\.([0-9a-f]{6})$');
  if v_parts is null then raise exception 'invalid_code'; end if;
  v_id := v_parts[1]::uuid;
  if v_parts[2] <> app.checkin_checksum(v_id) then raise exception 'invalid_code'; end if;
  select jsonb_build_object('id', c.id, 'name', c.name, 'phone', c.phone, 'email', c.email, 'customer_type', c.customer_type, 'email_confirmed', c.email_confirmed,
           'active_session', exists (select 1 from sessions s where s.customer_id = c.id and s.status = 'active'),
           'first_visit', (select count(*) from sessions s where s.customer_id = c.id) = 0)
    into v_r from customers c where c.id = v_id and c.deleted_at is null;
  if v_r is null then raise exception 'customer_not_found'; end if;
  return v_r;
end $$;
revoke all on function my_checkin_code(), customer_by_code(text) from public, anon;
grant execute on function my_checkin_code(), customer_by_code(text) to authenticated;
