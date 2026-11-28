-- RFC 8908 Captive Portal API support: what a phone on the Wi-Fi should be told about itself.
--   captive=false  -> the device has internet (active session);  captive=true -> it must open the app to start / pay.
create or replace function captive_status(p_mac text) returns jsonb
language plpgsql stable security definer set search_path = public, app as $$
declare v_a jsonb := radius_authorize(p_mac); v_left int; v_space text;
begin
  if coalesce((v_a ->> 'accept')::boolean, false) then
    select space_code into v_space from sessions where id = (v_a ->> 'session_id')::uuid;
    select coalesce(sum(minutes_left), 0) into v_left from hour_packs
     where customer_id = (v_a ->> 'customer_id')::uuid and space_code = v_space and (expires_at is null or expires_at > app.now());
    return jsonb_build_object('captive', false, 'seconds_remaining', case when v_left > 0 then v_left * 60 end);
  end if;
  return jsonb_build_object('captive', true, 'reason', v_a ->> 'reason');
end $$;
revoke all on function captive_status(text) from public, anon, authenticated;
grant execute on function captive_status(text) to service_role;
