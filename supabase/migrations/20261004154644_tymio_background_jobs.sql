-- Internal scheduler only. Credentials are provisioned separately in Vault.
create extension if not exists pg_cron;
create extension if not exists pg_net;
create or replace function tymio_private.dispatch_jobs()
returns bigint language plpgsql security invoker set search_path = '' as $$
declare job_token text; site_token text;
begin
 select decrypted_secret into job_token from vault.decrypted_secrets where name='tymio_job_token';
 select decrypted_secret into site_token from vault.decrypted_secrets where name='tymio_sites_service_token';
 if job_token is null or site_token is null then raise exception 'Tymio scheduler credentials missing'; end if;
 return net.http_post(
  url := 'https://tempo-calendrier-augustin.gcardon.chatgpt.site/api/jobs/run',
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||job_token,'OAI-Sites-Authorization','Bearer '||site_token),
  body := '{}'::jsonb, timeout_milliseconds := 55000);
end;
$$;
revoke all on function tymio_private.dispatch_jobs() from public, anon, authenticated;
-- Schedule is activated separately after a successful production dispatch.
