begin;
alter type public.admin_audit_action_type add value if not exists 'topup_approved';
alter type public.admin_audit_action_type add value if not exists 'topup_rejected';
commit;

begin;

create or replace function public.create_manual_topup_request(
  p_actor_profile_id uuid,
  p_amount_ghs integer,
  p_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_wallet public.wallet_accounts%rowtype;
  v_payment public.payment_transactions%rowtype;
begin
  if p_amount_ghs is null or p_amount_ghs <= 0 then
    raise exception 'amount_ghs must be greater than zero';
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  select *
  into v_wallet
  from public.wallet_accounts
  where profile_id = p_actor_profile_id;

  if not found then
    raise exception 'wallet account not found for profile %', p_actor_profile_id;
  end if;

  insert into public.payment_transactions (
    profile_id,
    wallet_account_id,
    provider_type,
    external_reference,
    gross_amount_ghs,
    credits_issued_mc,
    status,
    metadata
  )
  values (
    p_actor_profile_id,
    v_wallet.id,
    'other',
    'manual-topup-' || gen_random_uuid()::text,
    p_amount_ghs,
    p_amount_ghs::numeric(14,2),
    'pending',
    jsonb_build_object(
      'manual_topup_request', true,
      'request_note', nullif(btrim(coalesce(p_note, '')), '')
    )
  )
  returning * into v_payment;

  return jsonb_build_object(
    'payment_transaction_id', v_payment.id,
    'status', v_payment.status,
    'gross_amount_ghs', v_payment.gross_amount_ghs,
    'credits_issued_mc', v_payment.credits_issued_mc
  );
end;
$$;

create or replace function public.admin_approve_manual_topup_request(
  p_payment_transaction_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_payment public.payment_transactions%rowtype;
  v_result jsonb;
  v_note text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can approve manual top-up requests';
  end if;

  select *
  into v_payment
  from public.payment_transactions
  where id = p_payment_transaction_id
  for update;

  if not found then
    raise exception 'payment transaction not found: %', p_payment_transaction_id;
  end if;

  if coalesce((v_payment.metadata ->> 'manual_topup_request')::boolean, false) is not true then
    raise exception 'payment transaction % is not a manual top-up request', p_payment_transaction_id;
  end if;

  if v_payment.status <> 'pending' then
    raise exception 'manual top-up request % must be pending before approval; current status is %', p_payment_transaction_id, v_payment.status;
  end if;

  v_note := nullif(btrim(coalesce(p_admin_note, '')), '');

  update public.payment_transactions
  set
    status = 'succeeded',
    completed_at = timezone('utc', now()),
    metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
      'admin_note', v_note,
      'approved_by_profile_id', p_actor_profile_id
    )
  where id = p_payment_transaction_id;

  v_result := public.topup_wallet_credits(
    p_payment_transaction_id => p_payment_transaction_id,
    p_description => 'Manual wallet top-up approved by admin',
    p_metadata => jsonb_build_object(
      'manual_topup_request', true,
      'approved_by_profile_id', p_actor_profile_id
    )
  );

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'topup_approved',
    p_target_table => 'payment_transactions',
    p_target_id => p_payment_transaction_id,
    p_metadata => jsonb_build_object(
      'payment_transaction_id', p_payment_transaction_id,
      'beneficiary_profile_id', v_payment.profile_id,
      'wallet_account_id', v_payment.wallet_account_id,
      'gross_amount_ghs', v_payment.gross_amount_ghs,
      'credits_issued_mc', v_payment.credits_issued_mc,
      'admin_note', v_note
    )
  );

  return v_result || jsonb_build_object(
    'status', 'succeeded'
  );
end;
$$;

create or replace function public.admin_reject_manual_topup_request(
  p_payment_transaction_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_payment public.payment_transactions%rowtype;
  v_note text;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can reject manual top-up requests';
  end if;

  select *
  into v_payment
  from public.payment_transactions
  where id = p_payment_transaction_id
  for update;

  if not found then
    raise exception 'payment transaction not found: %', p_payment_transaction_id;
  end if;

  if coalesce((v_payment.metadata ->> 'manual_topup_request')::boolean, false) is not true then
    raise exception 'payment transaction % is not a manual top-up request', p_payment_transaction_id;
  end if;

  if v_payment.status <> 'pending' then
    raise exception 'manual top-up request % must be pending before rejection; current status is %', p_payment_transaction_id, v_payment.status;
  end if;

  v_note := nullif(btrim(coalesce(p_admin_note, '')), '');

  update public.payment_transactions
  set
    status = 'failed',
    metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
      'admin_note', v_note,
      'rejected_by_profile_id', p_actor_profile_id
    )
  where id = p_payment_transaction_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'topup_rejected',
    p_target_table => 'payment_transactions',
    p_target_id => p_payment_transaction_id,
    p_metadata => jsonb_build_object(
      'payment_transaction_id', p_payment_transaction_id,
      'beneficiary_profile_id', v_payment.profile_id,
      'wallet_account_id', v_payment.wallet_account_id,
      'gross_amount_ghs', v_payment.gross_amount_ghs,
      'credits_issued_mc', v_payment.credits_issued_mc,
      'admin_note', v_note
    )
  );

  return jsonb_build_object(
    'payment_transaction_id', p_payment_transaction_id,
    'status', 'failed'
  );
end;
$$;

commit;
