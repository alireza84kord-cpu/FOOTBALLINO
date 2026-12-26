create extension if not exists pg_net with schema extensions;

do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='footballino_match_cron_secret') then
  perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'footballino_match_cron_secret','Private shared secret for the scheduled Footballino match engine',null);
 end if;
end $$;

create or replace function public.footballino_validate_match_cron_secret(p_secret text)
returns boolean language sql security definer set search_path=''
as $$
 select exists(select 1 from vault.decrypted_secrets where name='footballino_match_cron_secret' and decrypted_secret=p_secret)
$$;
revoke all on function public.footballino_validate_match_cron_secret(text) from public,anon,authenticated;
grant execute on function public.footballino_validate_match_cron_secret(text) to service_role;

do $$
begin
 if exists(select 1 from cron.job where jobname='footballino-match-engine-poller') then
  perform cron.unschedule((select jobid from cron.job where jobname='footballino-match-engine-poller' limit 1));
 end if;
 perform cron.schedule('footballino-match-engine-poller','* * * * *',$job$
  select net.http_post(
   url := 'https://xunqpvhrpsfovfhhrotr.supabase.co/functions/v1/footballino-match-engine',
   headers := jsonb_build_object('Content-Type','application/json','x-footballino-cron-secret',
    (select decrypted_secret from vault.decrypted_secrets where name='footballino_match_cron_secret')),
   body := '{"source":"cron"}'::jsonb,
   timeout_milliseconds := 10000
  );
 $job$);
end $$;