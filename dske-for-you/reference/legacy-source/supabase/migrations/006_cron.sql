-- 006_cron.sql — periodic jobs (only where pg_cron exists, i.e. Supabase; skipped silently elsewhere)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('wifi-vs-sessions-scan', '*/5 * * * *', $job$select scan_wifi_mismatch('1 day')$job$);
  end if;
end $$;
