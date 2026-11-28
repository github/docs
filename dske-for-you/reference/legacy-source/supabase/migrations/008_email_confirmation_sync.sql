-- 008_email_confirmation_sync.sql
-- Gap fixed: customers can never set customers.email_confirmed themselves (004 guard), and nothing flipped it
-- after Supabase Auth confirmed the address -> every new customer stayed blocked ("email_not_confirmed").
--
-- Two independent paths (either is enough, both are safe to run):
--   1. trigger on auth.users (Supabase only): when email_confirmed_at is set, confirm the matching customer row;
--   2. sync_my_email_confirmation(): the app calls it right after sign-in / registration. Covers the ordering
--      "email link clicked BEFORE the customers row existed", which the trigger alone cannot.
-- Rule in both: the auth user's email must EQUAL customers.email — confirming your own mailbox never
-- confirms somebody else's address typed into the profile.

create or replace function app.confirm_customer_email(p_uid uuid, p_email text) returns int
language plpgsql security definer set search_path = public, app as $$
declare v_n int;
begin
  update customers set email_confirmed = true
   where auth_user_id = p_uid and lower(email) = lower(p_email) and not email_confirmed and deleted_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function app.confirm_customer_email(uuid, text) from public, anon, authenticated;
grant execute on function app.confirm_customer_email(uuid, text) to service_role;

create or replace function app.on_auth_user_confirmed() returns trigger
language plpgsql security definer set search_path = public, app as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    perform app.confirm_customer_email(new.id, new.email);
  end if;
  return new;
end $$;

-- Pull model for the signed-in customer: reads auth.users (invisible to API roles) on their behalf.
create or replace function sync_my_email_confirmation() returns boolean
language plpgsql security definer set search_path = public, app as $$
declare v_email text; v_at timestamptz;
begin
  if app.uid() is null then raise exception 'not_authenticated'; end if;
  select email, email_confirmed_at into v_email, v_at from auth.users where id = app.uid();
  if v_at is null or v_email is null then return false; end if;
  perform app.confirm_customer_email(app.uid(), v_email);
  return exists (select 1 from customers where auth_user_id = app.uid() and email_confirmed);
end $$;
revoke all on function sync_my_email_confirmation() from public, anon;
grant execute on function sync_my_email_confirmation() to authenticated;

-- The auth schema only exists on Supabase; skipped silently on plain Postgres / local test DBs.
do $$
begin
  if to_regclass('auth.users') is not null then
    drop trigger if exists on_auth_user_confirmed on auth.users;
    create trigger on_auth_user_confirmed
      after insert or update of email_confirmed_at, email on auth.users
      for each row execute function app.on_auth_user_confirmed();
  end if;
end $$;
