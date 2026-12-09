create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'crm_api_base_url') then
    perform vault.create_secret('https://YOUR-API.onrender.com', 'crm_api_base_url');
  end if;
  if not exists (select 1 from vault.secrets where name = 'crm_cron_secret') then
    perform vault.create_secret('change-me', 'crm_cron_secret');
  end if;
end $$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'crm_tick') then
    perform cron.unschedule('crm_tick');
  end if;
  if exists (select 1 from cron.job where jobname = 'crm_snapshot') then
    perform cron.unschedule('crm_snapshot');
  end if;
end $$;

select cron.schedule(
  'crm_tick',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'crm_api_base_url') || '/internal/cron/tick',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', (select decrypted_secret from vault.decrypted_secrets where name = 'crm_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

select cron.schedule(
  'crm_snapshot',
  '0 2 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'crm_api_base_url') || '/internal/cron/snapshot',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', (select decrypted_secret from vault.decrypted_secrets where name = 'crm_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

select jobid, jobname, schedule, active from cron.job order by jobid;
