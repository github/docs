-- Staff lifecycle: admins manage shift supervisors, the owner manages everyone (except himself); nobody can touch the owner.
create or replace function set_staff_active(p_staff uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public, app as $$
declare v_role text := app.role(); v_t staff%rowtype;
begin
  if v_role not in ('admin', 'owner') then raise exception 'forbidden'; end if;
  select * into v_t from staff where id = p_staff for update;
  if not found then raise exception 'staff_not_found'; end if;
  if v_t.auth_user_id = app.uid() then raise exception 'cannot_change_self'; end if;
  if v_role = 'admin' and v_t.role <> 'shift' then raise exception 'forbidden'; end if;
  if not p_active and exists (select 1 from shifts where staff_id = v_t.id and closed_at is null) then raise exception 'shift_open'; end if;
  update staff set active = p_active where id = p_staff;
  if v_role = 'admin' then
    perform app.raise_alert('staff_status_changed', 'info', jsonb_build_object('staff', v_t.id, 'active', p_active, 'by', app.uid()));
  end if;
end $$;
revoke all on function set_staff_active(uuid, boolean) from public, anon;
grant execute on function set_staff_active(uuid, boolean) to authenticated;

-- service_role-only wrapper used by the staff-admin edge function (app.is_owner_email stays unreachable for API users)
create or replace function is_owner_email_public(p_email text) returns boolean
language sql security definer set search_path = public, app as $$ select app.is_owner_email(p_email) $$;
revoke all on function is_owner_email_public(text) from public, anon, authenticated;
grant execute on function is_owner_email_public(text) to service_role;
