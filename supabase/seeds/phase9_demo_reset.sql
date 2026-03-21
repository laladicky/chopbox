begin;

-- Local-only reset helper for repeating the manual demo flow.
-- This keeps the demo auth users and profiles, but clears demo-stage business data
-- and restores the student wallet back to 200.00 MC available.

do $$
declare
  v_student_id uuid;
  v_student_wallet_id uuid;
begin
  select id into v_student_id
  from auth.users
  where email = 'student@chopbox.test';

  if v_student_id is null then
    raise exception 'Demo student auth user not found';
  end if;

  select id
  into v_student_wallet_id
  from public.wallet_accounts
  where profile_id = v_student_id;

  if v_student_wallet_id is null then
    raise exception 'Demo student wallet account not found';
  end if;

  delete from public.payout_request_items;
  delete from public.payout_requests;
  delete from public.vendor_earnings;
  delete from public.rider_earnings;
  delete from public.order_events;
  delete from public.orders;
  delete from public.wallet_transfers;

  delete from public.wallet_ledger
  where wallet_account_id = v_student_wallet_id
    and entry_type <> 'topup';

  update public.wallet_accounts
  set
    available_balance_mc = coalesce((
      select sum(available_delta_mc)
      from public.wallet_ledger
      where wallet_account_id = v_student_wallet_id
    ), 0),
    reserved_balance_mc = coalesce((
      select sum(reserved_delta_mc)
      from public.wallet_ledger
      where wallet_account_id = v_student_wallet_id
    ), 0)
  where id = v_student_wallet_id;
end $$;

commit;
