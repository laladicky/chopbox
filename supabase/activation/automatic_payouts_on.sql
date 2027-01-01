-- SWITCHES ON REAL AUTOMATIC PAYOUTS. Not a migration. Run only with the owner's final yes.
-- Before running: the Paystack key must be live, the Paystack balance funded, and transfer one-time codes turned off in Paystack.
-- Replace <ANON_KEY> with the project's public anon key. Ghana time is UTC all year.
begin;
create extension if not exists pg_cron;
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'payout_process_secret')
where not exists (select 1 from vault.secrets where name = 'payout_process_secret');

create or replace function public.call_process_payouts(p_body jsonb)
returns bigint language sql security definer set search_path to 'public' as $function$
  select net.http_post(
    url := 'https://mesklmylgefryvjtwnvd.supabase.co/functions/v1/process-payouts',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer <ANON_KEY>',
      'x-process-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'payout_process_secret')),
    body := p_body, timeout_milliseconds := 120000);
$function$;
revoke all on function public.call_process_payouts(jsonb) from public, anon, authenticated;

select cron.schedule('vendor-payouts-weekly', '0 9 * * 1', $$select public.call_process_payouts('{"action":"run","role":"vendor"}')$$);
select cron.schedule('rider-payouts-daily', '30 23 * * *', $$select public.call_process_payouts('{"action":"run","role":"rider"}')$$);
select cron.schedule('payouts-check', '*/30 * * * *', $$select public.call_process_payouts('{"action":"check"}')$$);

update public.payout_settings set auto_send_enabled = true, updated_at = now();
commit;

-- TO STOP EVERYTHING AT ONCE:
-- update public.payout_settings set auto_send_enabled = false, updated_at = now();
