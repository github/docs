-- =====================================================================
-- 012_owner_shield.sql — the hidden owner can never be discovered through customer/staff paths
--  * nobody can register a customer with the owner's login email (error is IDENTICAL to an ordinary duplicate email,
--    so it reveals nothing about the owner)
--  * the owner's Auth user can never be linked to a customer or staff row
-- =====================================================================
create or replace function app.is_owner_email(p_email text) returns boolean
language plpgsql stable security definer set search_path = public, app as $$
begin
  if to_regclass('auth.users') is null or p_email is null then return false; end if;
  return exists (select 1 from auth.users u join owner_identity o on o.auth_user_id = u.id where lower(u.email) = lower(p_email));
end $$;
revoke all on function app.is_owner_email(text) from public, anon, authenticated;

create or replace function app.shield_owner_customer() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if app.is_owner_email(new.email) then
    raise exception 'duplicate key value violates unique constraint "customers_email_key"' using errcode = '23505';
  end if;
  if new.auth_user_id is not null and exists (select 1 from owner_identity where auth_user_id = new.auth_user_id) then
    raise exception 'duplicate key value violates unique constraint "customers_email_key"' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger customers_owner_shield before insert or update of email, auth_user_id on customers for each row execute function app.shield_owner_customer();

create or replace function app.shield_owner_staff() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if exists (select 1 from owner_identity where auth_user_id = new.auth_user_id) then raise exception 'owner_cannot_be_staff'; end if;
  return new;
end $$;
create trigger staff_owner_shield before insert or update of auth_user_id on staff for each row execute function app.shield_owner_staff();
