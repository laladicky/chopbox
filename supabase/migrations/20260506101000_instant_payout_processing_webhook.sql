begin;

create extension if not exists pg_net;

create or replace function public.invoke_process_payouts_for_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_supabase_url text := nullif(current_setting('app.supabase_url', true), '');
  v_process_secret text := nullif(current_setting('app.payout_process_secret', true), '');
begin
  if new.status <> 'requested' then
    return new;
  end if;

  if v_supabase_url is null or v_process_secret is null then
    raise warning 'Skipping process-payouts webhook because app.supabase_url or app.payout_process_secret is not configured';
    return new;
  end if;

  perform net.http_post(
    url := concat(rtrim(v_supabase_url, '/'), '/functions/v1/process-payouts'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-process-secret', v_process_secret
    ),
    body := jsonb_build_object(
      'payout_request_id', new.id,
      'source', 'payout_requests_insert_trigger'
    )
  );

  return new;
end;
$$;

drop trigger if exists trigger_process_payouts_after_request on public.payout_requests;

create trigger trigger_process_payouts_after_request
after insert on public.payout_requests
for each row
when (new.status = 'requested')
execute function public.invoke_process_payouts_for_request();

commit;
