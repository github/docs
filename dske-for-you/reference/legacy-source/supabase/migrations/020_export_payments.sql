-- 020: accounting export. Admin/owner pull every paid payment for a Cairo-date range (for the accountant / Excel).
create or replace function export_payments(p_from date, p_to date) returns table (
  paid_at timestamptz, customer_name text, customer_phone text, kind pay_kind, method pay_method, amount numeric, staff_name text, reference text)
language plpgsql stable security definer set search_path = public, app as $$
begin
  if not app.is_admin() then raise exception 'forbidden'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'invalid_range'; end if;
  return query
    select p.paid_at, c.name, c.phone, p.kind, p.method, p.amount, s.name, p.provider_ref
      from payments p join customers c on c.id = p.customer_id left join staff s on s.id = p.recorded_by_staff
     where p.status = 'paid' and app.service_date(p.paid_at) between p_from and p_to
     order by p.paid_at;
end $$;
revoke all on function export_payments(date, date) from public, anon;
grant execute on function export_payments(date, date) to authenticated;
