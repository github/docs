-- =====================================================================
-- 011_classroom_bookings.sql — Floor-2 classroom calendar
-- A booking RESERVES time against the customer's prepaid classroom minutes (weekly/monthly offers).
-- Minutes are still consumed by the real session; booking only guarantees the slot and refuses over-booking.
-- =====================================================================
create table classroom_bookings (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid not null references customers(id),
  space_code    text not null default 'classroom' references spaces(code),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  status        text not null default 'booked' check (status in ('booked', 'cancelled')),
  note          text check (char_length(note) <= 200),
  booked_by     text not null check (booked_by in ('customer', 'shift', 'admin', 'owner')),
  cancel_reason text,
  cancelled_at  timestamptz,
  created_at    timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index classroom_bookings_time_idx on classroom_bookings (starts_at, ends_at) where status = 'booked';
create index classroom_bookings_customer_idx on classroom_bookings (customer_id, starts_at);

alter table classroom_bookings enable row level security;
create policy bookings_read on classroom_bookings for select using (customer_id = app.customer_id() or app.is_staff());
grant select on classroom_bookings to authenticated;      -- writes only through the functions below
create trigger audit_classroom_bookings after insert or update or delete on classroom_bookings for each row execute function app.audit_row();
create trigger stamp_classroom_bookings before insert on classroom_bookings for each row execute function app.stamp_time();

-- ------------------------------------------------------------------ rules
create or replace function app.book_slot(p_customer uuid, p_start timestamptz, p_end timestamptz, p_note text, p_by text)
returns uuid language plpgsql security definer set search_path = public, app as $$
declare
  v_inc int := greatest(app.setting_int('billing_increment_minutes', 15), 1);
  v_min int := (extract(epoch from (p_end - p_start)) / 60)::int;
  v_left int; v_reserved int; v_id uuid;
begin
  if p_start is null or p_end is null then raise exception 'invalid_slot'; end if;
  if (extract(epoch from p_start)::bigint / 60) % v_inc <> 0 or v_min % v_inc <> 0 then raise exception 'invalid_slot_alignment'; end if;
  if v_min < 30 or v_min > 480 then raise exception 'invalid_duration'; end if;
  if p_start < app.now() then raise exception 'slot_in_past'; end if;
  if p_start > app.now() + make_interval(days => app.setting_int('booking_horizon_days', 60)) then raise exception 'slot_too_far'; end if;
  if not exists (select 1 from customers where id = p_customer and deleted_at is null and email_confirmed) then raise exception 'customer_not_found'; end if;

  perform pg_advisory_xact_lock(hashtext('classroom_bookings'));                 -- serialise: one class at a time, no double booking
  if exists (select 1 from classroom_bookings where status = 'booked' and starts_at < p_end and ends_at > p_start) then
    raise exception 'slot_taken';
  end if;

  select coalesce(sum(minutes_left), 0) into v_left from hour_packs
   where customer_id = p_customer and space_code = 'classroom' and (expires_at is null or expires_at > p_start);
  select coalesce(sum((extract(epoch from (ends_at - starts_at)) / 60)::int), 0) into v_reserved from classroom_bookings
   where customer_id = p_customer and status = 'booked' and ends_at > app.now();
  if v_left - v_reserved < v_min then raise exception 'insufficient_classroom_minutes'; end if;

  insert into classroom_bookings (customer_id, starts_at, ends_at, note, booked_by) values (p_customer, p_start, p_end, left(p_note, 200), p_by)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function app.book_slot(uuid, timestamptz, timestamptz, text, text) from public, anon, authenticated;

create or replace function book_classroom(p_start timestamptz, p_end timestamptz) returns uuid
language plpgsql security definer set search_path = public, app as $$
begin
  if app.role() <> 'customer' then raise exception 'not_authenticated'; end if;
  return app.book_slot(app.customer_id(), p_start, p_end, null, 'customer');
end $$;

create or replace function book_classroom_for(p_customer uuid, p_start timestamptz, p_end timestamptz, p_note text default null) returns uuid
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  return app.book_slot(p_customer, p_start, p_end, p_note, app.role());
end $$;

create or replace function cancel_classroom_booking(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public, app as $$
declare v_b classroom_bookings%rowtype; v_role text := app.role();
begin
  select * into v_b from classroom_bookings where id = p_id for update;
  if not found then raise exception 'booking_not_found'; end if;
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'customer' then
    if v_b.customer_id is distinct from app.customer_id() then raise exception 'booking_not_found'; end if;
    if v_b.starts_at - app.now() < make_interval(hours => app.setting_int('booking_cancel_hours', 2)) then raise exception 'cancel_window_passed'; end if;
  end if;
  if v_b.status = 'cancelled' then return; end if;                                   -- idempotent
  update classroom_bookings set status = 'cancelled', cancelled_at = app.now(), cancel_reason = left(coalesce(p_reason, ''), 200) where id = p_id;
  if v_role in ('shift', 'admin') then
    perform app.raise_alert('booking_cancelled_by_staff', 'info', jsonb_build_object('booking', p_id, 'by', app.uid(), 'role', v_role, 'starts_at', v_b.starts_at));
  end if;
end $$;

-- busy slots for everyone (names only for staff and the owner of the booking)
create or replace function classroom_calendar(p_from timestamptz, p_to timestamptz)
returns table (id uuid, starts_at timestamptz, ends_at timestamptz, mine boolean, customer_name text)
language sql stable security definer set search_path = public, app as $$
  select b.id, b.starts_at, b.ends_at, (b.customer_id = app.customer_id()) as mine,
         case when app.is_staff() then c.name end
    from classroom_bookings b join customers c on c.id = b.customer_id
   where app.role() is not null and b.status = 'booked' and b.starts_at < p_to and b.ends_at > p_from
   order by b.starts_at
$$;

revoke all on function book_classroom(timestamptz, timestamptz), book_classroom_for(uuid, timestamptz, timestamptz, text),
                       cancel_classroom_booking(uuid, text), classroom_calendar(timestamptz, timestamptz) from public, anon;
grant execute on function book_classroom(timestamptz, timestamptz), cancel_classroom_booking(uuid, text), classroom_calendar(timestamptz, timestamptz) to authenticated;
grant execute on function book_classroom_for(uuid, timestamptz, timestamptz, text) to authenticated;

insert into app_settings (key, value) values ('booking_horizon_days', '60'), ('booking_cancel_hours', '2') on conflict (key) do nothing;
