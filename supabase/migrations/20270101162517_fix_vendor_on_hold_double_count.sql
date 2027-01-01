-- A vendor's on_hold figure also included their available balance. Count only earnings that are on hold.
begin;

do $fix$
declare
  v_definition text := pg_get_functiondef('public.get_available_payout_balance(uuid)'::regprocedure);
  v_old constant text := 'select v_on_hold_amount_ghs + coalesce(sum(greatest(';
  v_vendor uuid;
  v_balance jsonb;
  v_unpaid numeric;
begin
  if (length(v_definition) - length(replace(v_definition, v_old, ''))) <> length(v_old) then
    raise exception 'expected exactly one match for: %', v_old;
  end if;
  execute replace(v_definition, v_old, 'select coalesce(sum(greatest(');

  -- available + reserved + on hold must equal what each vendor has earned and not been paid.
  for v_vendor in select id from public.profiles where role = 'vendor' loop
    v_balance := public.get_available_payout_balance(v_vendor);
    select coalesce(sum(e.net_amount_mc - coalesce((
      select sum(i.amount_mc) from public.payout_request_items i
      join public.payout_requests r on r.id = i.payout_request_id
      where i.vendor_earning_id = e.id and r.status = 'paid'
    ), 0)), 0)
    into v_unpaid
    from public.vendor_earnings e
    where e.vendor_profile_id = v_vendor and e.settlement_status in ('available', 'on_hold');

    if (v_balance->>'available_amount_ghs')::numeric + (v_balance->>'reserved_amount_ghs')::numeric
      + (v_balance->>'on_hold_amount_ghs')::numeric <> v_unpaid then
      raise exception 'balance for vendor % does not add up: % against %', v_vendor, v_balance, v_unpaid;
    end if;
  end loop;
end;
$fix$;

commit;
