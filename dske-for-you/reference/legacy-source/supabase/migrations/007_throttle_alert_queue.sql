-- 007_throttle_alert_queue.sql
--  * login_throttle + throttle_hit(): rate-limit for the phone-login edge function (service_role only)
--  * claim_alerts()/release_alerts(): race-free alert delivery queue (FOR UPDATE SKIP LOCKED) for the dispatcher

-- ------------------------------------------------------------ rate limiting
create table login_throttle (
  id  bigint generated always as identity primary key,
  key text not null,
  at  timestamptz not null default now()
);
create index login_throttle_key_idx on login_throttle (key, at desc);

alter table login_throttle enable row level security;           -- no policies: unreachable from the API
revoke all on login_throttle from public, anon, authenticated;
grant all on login_throttle to service_role;
grant usage, select on sequence login_throttle_id_seq to service_role;

-- true = allowed (and recorded), false = limit reached inside the window
create or replace function throttle_hit(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = public, app as $$
declare v_n int;
begin
  if p_key is null or length(p_key) = 0 or p_max < 1 then raise exception 'bad_throttle_args'; end if;
  delete from login_throttle where at < app.now() - interval '1 day';
  select count(*) into v_n from login_throttle where key = p_key and at > app.now() - p_window;
  if v_n >= p_max then return false; end if;
  insert into login_throttle (key, at) values (p_key, app.now());
  return true;
end $$;
revoke all on function throttle_hit(text, int, interval) from public, anon, authenticated;
grant execute on function throttle_hit(text, int, interval) to service_role;

-- ------------------------------------------------------------ alert queue
-- Atomically claims undelivered alerts (marks them delivered); concurrent dispatchers never get the same row.
create or replace function claim_alerts(p_limit int default 50) returns setof alerts
language sql security definer set search_path = public as $$
  update alerts set delivered = true
   where id in (select id from alerts where not delivered order by id
                 limit least(greatest(p_limit, 1), 200) for update skip locked)
  returning *;
$$;

-- Give claimed alerts back to the queue when every channel failed.
create or replace function release_alerts(p_ids bigint[]) returns void
language sql security definer set search_path = public as $$
  update alerts set delivered = false where id = any(p_ids);
$$;

revoke all on function claim_alerts(int), release_alerts(bigint[]) from public, anon, authenticated;
grant execute on function claim_alerts(int), release_alerts(bigint[]) to service_role;
