-- 018: found by the wide simulator sweep (seed 23) — deleting a customer left their future classroom bookings "booked":
-- the slot stayed blocked for everyone and nobody but staff could cancel it. Deleting now frees those slots.
create or replace function delete_customer(p_customer uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  if exists (select 1 from sessions where customer_id = p_customer and status = 'active') then
    raise exception 'customer_has_active_session';
  end if;
  if exists (select 1 from sessions where customer_id = p_customer and status = 'closed' and payment_status = 'unpaid' and amount > 0)
     or exists (select 1 from orders where customer_id = p_customer and payment_status = 'unpaid' and status <> 'cancelled' and total > 0) then
    raise exception 'customer_has_unpaid_balance';
  end if;
  update customers set deleted_at = app.now() where id = p_customer and deleted_at is null;
  if not found then raise exception 'customer_not_found'; end if;
  update classroom_bookings set status = 'cancelled', cancelled_at = app.now(), cancel_reason = 'customer account deleted'
   where customer_id = p_customer and status = 'booked' and ends_at > app.now();
end $$;
