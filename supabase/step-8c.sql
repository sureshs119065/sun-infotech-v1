-- =====================================================================
-- TECHNEST step 8C: security hardening. Idempotent, run ONCE after schema.sql + step-7d.sql.
-- RLS already blocks writes for everyone except the owner. This adds a second lock:
-- the anonymous role also loses the table privileges for writes, so even a mistaken policy
-- could not open them to visitors.
-- =====================================================================
revoke insert, update, delete, truncate on public.products       from anon;
revoke insert, update, delete, truncate on public.services       from anon;
revoke insert, update, delete, truncate on public.store_settings from anon;
revoke all                              on public.owner_emails   from anon;

-- Nobody (not even a signed-in owner) may delete or insert the single settings row or edit owner_emails from the browser
revoke insert, delete, truncate on public.store_settings from authenticated;
revoke insert, update, delete, truncate on public.owner_emails from authenticated;

-- Quick self-check: should list ONLY the owner policies for writes
-- select tablename, policyname, cmd from pg_policies where schemaname in ('public','storage') order by 1,3;
