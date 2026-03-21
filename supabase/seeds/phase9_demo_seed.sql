begin;

-- Phase 9 demo seed
-- Before running this file, create these auth users in Supabase Auth:
--   student@chopbox.test
--   vendor@chopbox.test
--   rider@chopbox.test
--
-- This seed:
-- 1. creates matching profiles
-- 2. creates wallet accounts if missing
-- 3. creates a succeeded payment transaction for the student
-- 4. issues starter Meal Credits through the approved topup_wallet_credits flow
--
-- Important:
-- - run this only after all migrations are applied
-- - this seed is meant to be run manually from a privileged SQL session
-- - rerunning it is safe: it will not issue the same top-up twice

do $$
declare
  v_student_id uuid;
  v_vendor_id uuid;
  v_rider_id uuid;
  v_student_wallet_id uuid;
  v_seed_payment_id uuid;
begin
  select id into v_student_id
  from auth.users
  where email = 'student@chopbox.test';

  select id into v_vendor_id
  from auth.users
  where email = 'vendor@chopbox.test';

  select id into v_rider_id
  from auth.users
  where email = 'rider@chopbox.test';

  if v_student_id is null or v_vendor_id is null or v_rider_id is null then
    raise exception 'Create the auth users first: student@chopbox.test, vendor@chopbox.test, rider@chopbox.test';
  end if;

  insert into public.profiles (id, role, full_name)
  values
    (v_student_id, 'student', 'Demo Student'),
    (v_vendor_id, 'vendor', 'Demo Vendor'),
    (v_rider_id, 'rider', 'Demo Rider')
  on conflict (id) do update
  set
    role = excluded.role,
    full_name = excluded.full_name;

  insert into public.wallet_accounts (profile_id)
  values (v_student_id)
  on conflict (profile_id) do nothing;

  insert into public.wallet_accounts (profile_id)
  values (v_vendor_id)
  on conflict (profile_id) do nothing;

  insert into public.wallet_accounts (profile_id)
  values (v_rider_id)
  on conflict (profile_id) do nothing;

  select id
  into v_student_wallet_id
  from public.wallet_accounts
  where profile_id = v_student_id;

  if v_student_wallet_id is null then
    raise exception 'Student wallet account was not created';
  end if;

  insert into public.payment_transactions (
    profile_id,
    wallet_account_id,
    provider_type,
    external_reference,
    gross_amount_ghs,
    credits_issued_mc,
    status,
    completed_at,
    metadata
  )
  values (
    v_student_id,
    v_student_wallet_id,
    'momo',
    'phase9-demo-topup-20260320',
    20000,
    200.00,
    'succeeded',
    timezone('utc', now()),
    jsonb_build_object('seed', 'phase9_demo_seed')
  )
  on conflict (provider_type, external_reference) do nothing
  returning id into v_seed_payment_id;

  if v_seed_payment_id is null then
    select id
    into v_seed_payment_id
    from public.payment_transactions
    where provider_type = 'momo'
      and external_reference = 'phase9-demo-topup-20260320';
  end if;

  if not exists (
    select 1
    from public.wallet_ledger
    where payment_transaction_id = v_seed_payment_id
      and entry_type = 'topup'
  ) then
    perform public.topup_wallet_credits(
      p_payment_transaction_id => v_seed_payment_id,
      p_description => 'Phase 9 demo starter top-up',
      p_metadata => jsonb_build_object('seed', 'phase9_demo_seed')
    );
  end if;
end $$;

commit;
