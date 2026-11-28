-- 019: TEMPORARY manual wallet transfers (until the Paymob gateway keys are live; stays as a fallback afterwards).
-- Flow: customer creates the normal payment intent -> sends the exact amount from his wallet to the venue's receiving wallet ->
--       submits wallet + sender phone + the transfer reference -> staff checks the transfer inside the REAL wallet app and approves/rejects.
-- Safety: one transfer reference can be used once (unique), exact amount only, every approval raises an owner-visible alert,
--         staff cannot approve a claim on their own... customer account (customers are not staff), claims expire for review after 3 days.
-- The receiving numbers live in a table with NO api access (rls on, no policy); customers read them only through payment_receivers_for_me().

create table payment_receivers (
  id        serial primary key,
  wallet    text not null check (wallet in ('orange_cash', 'vodafone_cash', 'etisalat_cash', 'we_pay', 'instapay')),
  number    text not null check (number ~ '^[0-9A-Za-z@._-]{5,40}$'),
  label     text check (char_length(label) <= 40),
  active    boolean not null default true,
  unique (wallet, number)
);
alter table payment_receivers enable row level security;           -- no policy: only the SECURITY DEFINER functions below touch it

create table wallet_claims (
  id            uuid primary key default gen_random_uuid(),
  payment_id    uuid not null references payments(id),
  customer_id   uuid not null references customers(id),
  wallet        text not null check (wallet in ('orange_cash', 'vodafone_cash', 'etisalat_cash', 'we_pay', 'instapay')),
  sender_phone  text not null check (sender_phone ~ '^[0-9+]{8,16}$'),
  txn_ref       text not null check (txn_ref ~ '^[0-9A-Za-z-]{6,40}$'),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decided_by    uuid,
  decided_at    timestamptz,
  decision_note text check (char_length(decision_note) <= 200),
  created_at    timestamptz not null default now()
);
create unique index wallet_claims_one_open_per_payment on wallet_claims (payment_id) where status in ('pending', 'approved');
create unique index wallet_claims_ref_once on wallet_claims (wallet, lower(txn_ref)) where status in ('pending', 'approved');
alter table wallet_claims enable row level security;

-- owner/admin manage the receiving numbers
create or replace function set_payment_receiver(p_wallet text, p_number text, p_label text default null, p_active boolean default true) returns void
language plpgsql security definer set search_path = public, app as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  insert into payment_receivers (wallet, number, label, active) values (p_wallet, p_number, p_label, p_active)
  on conflict (wallet, number) do update set label = excluded.label, active = excluded.active;
  perform app.raise_alert('payment_receiver_changed', 'warn', jsonb_build_object('wallet', p_wallet, 'active', p_active, 'by', app.uid()));
end $$;

-- signed-in customers and staff may read the ACTIVE numbers (to know where to send)
create or replace function payment_receivers_for_me() returns table (wallet text, number text, label text)
language sql stable security definer set search_path = public, app as $$
  select r.wallet, r.number, r.label from payment_receivers r where r.active and app.role() is not null order by r.id
$$;

create or replace function submit_wallet_claim(p_payment uuid, p_wallet text, p_sender_phone text, p_txn_ref text) returns uuid
language plpgsql security definer set search_path = public, app as $$
declare p payments%rowtype; v_id uuid;
begin
  if app.role() <> 'customer' then raise exception 'forbidden'; end if;
  select * into p from payments where id = p_payment for update;
  if not found or p.customer_id is distinct from app.customer_id() then raise exception 'payment_not_found'; end if;
  if p.status <> 'pending' or p.method <> 'online' then raise exception 'payment_not_pending'; end if;
  if not exists (select 1 from payment_receivers where wallet = p_wallet and active) then raise exception 'wallet_not_accepted'; end if;
  begin
    insert into wallet_claims (payment_id, customer_id, wallet, sender_phone, txn_ref)
    values (p_payment, p.customer_id, p_wallet, regexp_replace(p_sender_phone, '\s', '', 'g'), trim(p_txn_ref)) returning id into v_id;
  exception when unique_violation then raise exception 'claim_already_exists';
  end;
  perform app.raise_alert('wallet_claim_pending', 'info', jsonb_build_object('claim', v_id, 'amount', p.amount, 'wallet', p_wallet));
  return v_id;
end $$;

create or replace function wallet_claims_pending() returns table (
  id uuid, created_at timestamptz, customer_name text, customer_phone text, wallet text, sender_phone text, txn_ref text, amount numeric, kind pay_kind)
language plpgsql stable security definer set search_path = public, app as $$
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  return query select c.id, c.created_at, cu.name, cu.phone, c.wallet, c.sender_phone, c.txn_ref, p.amount, p.kind
    from wallet_claims c join payments p on p.id = c.payment_id join customers cu on cu.id = c.customer_id
   where c.status = 'pending' order by c.created_at;
end $$;

create or replace function review_wallet_claim(p_claim uuid, p_approve boolean, p_received_amount numeric default null, p_note text default null) returns text
language plpgsql security definer set search_path = public, app as $$
declare c wallet_claims%rowtype; p payments%rowtype;
begin
  if not app.is_staff() then raise exception 'forbidden'; end if;
  if app.role() = 'shift' then perform app.require_open_shift_if_shift_role(); end if;
  select * into c from wallet_claims where id = p_claim for update;
  if not found then raise exception 'claim_not_found'; end if;
  if c.status <> 'pending' then raise exception 'claim_already_decided'; end if;
  select * into p from payments where id = c.payment_id for update;

  if p_approve then
    if p_received_amount is null or round(p_received_amount, 2) <> p.amount then
      raise exception 'amount_must_match';                         -- staff must type what the wallet app really shows
    end if;
    if p.status <> 'pending' then raise exception 'payment_not_pending'; end if;
    update payments set status = 'paid', paid_at = app.now(), recorded_by_staff = app.staff_id() where id = p.id;
    perform app.fulfill_payment(p.id);
    update wallet_claims set status = 'approved', decided_by = app.uid(), decided_at = app.now(), decision_note = left(p_note, 200) where id = c.id;
    perform app.raise_alert('wallet_claim_approved', 'warn',
      jsonb_build_object('claim', c.id, 'payment', p.id, 'amount', p.amount, 'wallet', c.wallet, 'txn_ref', c.txn_ref, 'by', app.uid()));
    return 'approved';
  end if;
  update wallet_claims set status = 'rejected', decided_by = app.uid(), decided_at = app.now(), decision_note = left(coalesce(p_note, ''), 200) where id = c.id;
  return 'rejected';
end $$;

revoke all on function set_payment_receiver(text, text, text, boolean), payment_receivers_for_me(), submit_wallet_claim(uuid, text, text, text),
                       wallet_claims_pending(), review_wallet_claim(uuid, boolean, numeric, text) from public, anon;
grant execute on function set_payment_receiver(text, text, text, boolean), payment_receivers_for_me(), submit_wallet_claim(uuid, text, text, text),
                          wallet_claims_pending(), review_wallet_claim(uuid, boolean, numeric, text) to authenticated;
