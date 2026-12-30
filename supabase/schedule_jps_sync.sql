-- One-time setup for a 15-minute JPS/JKR refresh.
-- Before running this SQL:
-- 1) Deploy supabase/functions/sync-jps to the project.
-- 2) In Supabase Vault, store the project URL as secret name 'project_url'.
-- 3) In Supabase Vault, store the project's default Secret API key as 'secret_key'.
-- Never put the secret key in application/browser code or commit it to this file.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid)
from cron.job
where jobname = 'sync-jps-selangor-every-15-minutes';

select cron.schedule(
  'sync-jps-selangor-every-15-minutes',
  '*/15 * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/sync-jps',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'secret_key')
      ),
      body := jsonb_build_object('requested_at', now())
    );
  $$
);
