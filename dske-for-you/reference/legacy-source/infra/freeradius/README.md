# FreeRADIUS ↔ Supabase (MAC authentication, internet only while a session is active)

Flow: device joins the hotspot → router sends an Access-Request with the device MAC → FreeRADIUS calls
`POST {SUPABASE_URL}/functions/v1/radius/authorize` → **200 = accept (Session-Timeout 900 s)**, **401 = reject**.
Accounting Start/Interim/Stop → `POST …/radius/accounting`. Every 15 min the router re-authorizes, and the
`radius-sweep` cron kicks any device whose session already closed (MikroTik REST).

1. `mods-available/rest` → copy `rest.conf` (set `SUPABASE_URL`, `RADIUS_SECRET`; the same secret is the edge-function secret `RADIUS_SECRET`).
2. `sites-available/default` → merge `default.snippet` (authorize + accounting sections).
3. MikroTik: `infra/mikrotik/hotspot.rsc` (RADIUS client, MAC auth, walled garden for the customer app + Paymob).
4. Captive-portal login page redirects to the customer app with `?mac=$(mac)` — the app links the device automatically.

Validate against your FreeRADIUS 3.x / RouterOS 7.x in a lab first: attribute spellings in `rlm_rest` JSON bodies differ slightly between versions.
