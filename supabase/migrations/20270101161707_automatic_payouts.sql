-- Automatic payouts: vendors weekly, riders daily. Nothing here sends money or schedules anything.
-- process-payouts can only send while payout_settings.auto_send_enabled is true, and it starts false.
begin;

create table public.payout_settings (
  id boolean primary key default true check (id),
  auto_send_enabled boolean not null default false,
  vendor_min_mc numeric(14,2) not null default 50 check (vendor_min_mc > 0),
  rider_min_mc numeric(14,2) not null default 20 check (rider_min_mc > 0),
  vendor_hold_hours integer not null default 8 check (vendor_hold_hours >= 0),
  rider_hold_hours integer not null default 2 check (rider_hold_hours >= 0),
  vendor_review_over_mc numeric(14,2) not null default 1000 check (vendor_review_over_mc > 0),
  rider_review_over_mc numeric(14,2) not null default 200 check (rider_review_over_mc > 0),
  run_review_over_mc numeric(14,2) not null default 5000 check (run_review_over_mc > 0),
  new_number_hold_hours integer not null default 72 check (new_number_hold_hours >= 0),
  old_earning_days integer not null default 30 check (old_earning_days > 0),
  updated_at timestamptz not null default now()
);
insert into public.payout_settings default values;

alter table public.payout_settings enable row level security;
revoke all on public.payout_settings from anon, authenticated;
grant select on public.payout_settings to authenticated;
create policy payout_settings_select_admin_only on public.payout_settings for select using (public.is_admin());

alter table public.payout_requests
  add column source text not null default 'manual' check (source in ('manual', 'automatic')),
  add column hold_reasons text[] not null default '{}',
  add column period_end date,
  add column transfer_status text check (transfer_status in ('sending', 'pending', 'success', 'failed'));

-- One automatic payout per person per period, however often a run is repeated.
create unique index payout_requests_one_automatic_per_period
  on public.payout_requests (beneficiary_profile_id, period_end)
  where source = 'automatic' and status <> 'rejected';

-- When a payout number last changed, kept by the database so the account holder can't edit it.
alter table public.profiles add column payout_destination_changed_at timestamptz;

create function public._guard_payout_destination()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
begin
  if new.momo_network is distinct from old.momo_network
    or new.momo_number is distinct from old.momo_number then
    new.payout_destination_changed_at := now();
    if auth.uid() is not null or new.paystack_recipient_code is not distinct from old.paystack_recipient_code then
      new.paystack_recipient_code := null;
    end if;
  elsif auth.uid() is not null then
    new.payout_destination_changed_at := old.payout_destination_changed_at;
    new.paystack_recipient_code := old.paystack_recipient_code;
  end if;
  return new;
end;
$function$;

create trigger guard_payout_destination
before update of momo_network, momo_number, paystack_recipient_code, payout_destination_changed_at
on public.profiles
for each row execute function public._guard_payout_destination();

create function public._is_payout_verified(p_profile_id uuid, p_role text)
returns boolean
language sql
stable
set search_path to 'public'
as $function$
  select case p_role
    when 'vendor' then exists (select 1 from public.vendors where profile_id = p_profile_id and is_approved)
    when 'rider' then exists (select 1 from public.riders where profile_id = p_profile_id and is_verified)
    else false
  end;
$function$;

-- Reasons about the person or the amount that send a payout to a human.
create function public._payout_account_hold_reasons(
  p_profile_id uuid, p_role text, p_amount numeric, p_ignore_request_id uuid default null
)
returns text[]
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_settings public.payout_settings%rowtype;
  v_profile public.profiles%rowtype;
  v_limit numeric;
  v_past_count integer;
  v_past_average numeric;
  v_reasons text[] := '{}';
begin
  select * into strict v_settings from public.payout_settings;
  select * into strict v_profile from public.profiles where id = p_profile_id;

  if public._is_account_suspended(p_profile_id) then
    v_reasons := v_reasons || 'Account is suspended'::text;
  end if;

  v_limit := case p_role when 'vendor' then v_settings.vendor_review_over_mc else v_settings.rider_review_over_mc end;
  if p_amount > v_limit then
    v_reasons := v_reasons || format('Over the %s MC limit for automatic payouts', trim_scale(v_limit));
  end if;

  select count(*), avg(total_amount_mc) into v_past_count, v_past_average
  from public.payout_requests
  where beneficiary_profile_id = p_profile_id and source = 'automatic' and status = 'paid';
  if v_past_count >= 3 and p_amount > 3 * v_past_average then
    v_reasons := v_reasons || 'More than 3 times their usual payout'::text;
  end if;

  if v_profile.payout_destination_changed_at is null
    or v_profile.payout_destination_changed_at > now() - make_interval(hours => v_settings.new_number_hold_hours) then
    v_reasons := v_reasons || 'Mobile money number was added or changed recently'::text;
  end if;

  if exists (
    select 1 from public.profiles p
    where p.id <> p_profile_id and p.momo_number = v_profile.momo_number
  ) then
    v_reasons := v_reasons || 'Another account uses the same mobile money number'::text;
  end if;

  if exists (
    select 1 from public.payout_requests pr
    where pr.beneficiary_profile_id = p_profile_id
      and pr.status in ('requested', 'approved')
      and pr.id is distinct from p_ignore_request_id
  ) then
    v_reasons := v_reasons || 'An earlier payout is still unfinished'::text;
  end if;

  return v_reasons;
end;
$function$;

-- Reasons about the orders being paid for that send a payout to a human.
create function public._payout_order_hold_reasons(p_role text, p_order_ids uuid[])
returns text[]
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_reasons text[] := '{}';
begin
  if exists (select 1 from public.orders where id = any(p_order_ids) and status <> 'delivered') then
    v_reasons := v_reasons || 'An order is no longer marked delivered'::text;
  end if;

  if exists (select 1 from public.order_issues where order_id = any(p_order_ids) and status in ('open', 'in_review')) then
    v_reasons := v_reasons || 'An order has an open complaint'::text;
  end if;

  if exists (select 1 from public.orders where id = any(p_order_ids) and needs_admin_attention) then
    v_reasons := v_reasons || 'An order is flagged for an admin'::text;
  end if;

  if (p_role = 'vendor' and exists (
        select 1 from public.vendor_earnings e join public.orders o on o.id = e.order_id
        where o.id = any(p_order_ids)
          and (e.net_amount_mc is distinct from o.vendor_net_amount or e.vendor_profile_id is distinct from o.vendor_profile_id)))
    or (p_role = 'rider' and exists (
        select 1 from public.rider_earnings e join public.orders o on o.id = e.order_id
        where o.id = any(p_order_ids)
          and (e.net_amount_mc is distinct from o.rider_earning_amount or e.rider_profile_id is distinct from o.rider_profile_id))) then
    v_reasons := v_reasons || 'Earnings don''t match the order'::text;
  end if;

  if exists (
    select 1 from public.orders o cross join public.payout_settings s
    where o.id = any(p_order_ids) and o.delivered_at < now() - make_interval(days => s.old_earning_days)
  ) then
    v_reasons := v_reasons || 'Includes old earnings'::text;
  end if;

  return v_reasons;
end;
$function$;

-- Delivered, past the hold, not reversed and not already in another payout.
-- Vendor weeks run Monday to Sunday in Ghana time, which is UTC all year.
create function public._payout_eligible_earnings(p_role text, p_run_at timestamptz)
returns table (profile_id uuid, earning_id uuid, order_id uuid, amount_mc numeric)
language sql
stable
set search_path to 'public'
as $function$
  select e.vendor_profile_id, e.id, o.id, e.net_amount_mc - used.amount
  from public.vendor_earnings e
  join public.orders o on o.id = e.order_id
  cross join public.payout_settings s
  cross join lateral (
    select coalesce(sum(i.amount_mc), 0) as amount from public.payout_request_items i where i.vendor_earning_id = e.id
  ) used
  where p_role = 'vendor'
    and e.settlement_status in ('on_hold', 'available')
    and e.reversed_at is null
    and o.status = 'delivered'
    and o.delivered_at < date_trunc('week', p_run_at at time zone 'UTC') at time zone 'UTC'
    and o.delivered_at <= p_run_at - make_interval(hours => s.vendor_hold_hours)
    and e.net_amount_mc > used.amount
  union all
  select e.rider_profile_id, e.id, o.id, e.net_amount_mc - used.amount
  from public.rider_earnings e
  join public.orders o on o.id = e.order_id
  cross join public.payout_settings s
  cross join lateral (
    select coalesce(sum(i.amount_mc), 0) as amount from public.payout_request_items i where i.rider_earning_id = e.id
  ) used
  where p_role = 'rider'
    and e.settlement_status = 'available'
    and e.reversed_at is null
    and o.status = 'delivered'
    and o.delivered_at <= p_run_at - make_interval(hours => s.rider_hold_hours)
    and e.net_amount_mc > used.amount;
$function$;

-- What a run at p_run_at would do. Reads only. decision: pay, hold (needs a human) or roll_over (waits for next time).
create function public.preview_automatic_payouts(p_role text, p_run_at timestamptz default now())
returns table (profile_id uuid, name text, amount_mc numeric, order_count integer, decision text, reasons text[], order_ids uuid[])
language sql
stable
set search_path to 'public'
as $function$
  with totals as (
    select e.profile_id, sum(e.amount_mc) as amount_mc, count(*)::integer as order_count, array_agg(e.order_id) as order_ids
    from public._payout_eligible_earnings(p_role, p_run_at) e
    group by e.profile_id
  ), checked as (
    select t.*, coalesce(nullif(p.business_name, ''), p.full_name, 'Unnamed') as name,
      array_remove(array[
        case when not public._is_payout_verified(t.profile_id, p_role) then 'Not verified' end,
        case when t.amount_mc < (case p_role when 'vendor' then s.vendor_min_mc else s.rider_min_mc end) then 'Below the minimum' end,
        case when p.momo_number is null or p.momo_network is null then 'No mobile money number saved' end
      ], null) as roll_reasons,
      public._payout_account_hold_reasons(t.profile_id, p_role, t.amount_mc)
        || public._payout_order_hold_reasons(p_role, t.order_ids) as hold_reasons,
      s.run_review_over_mc
    from totals t
    join public.profiles p on p.id = t.profile_id
    cross join public.payout_settings s
  ), capped as (
    select c.*,
      cardinality(roll_reasons) = 0 and cardinality(hold_reasons) = 0
        and sum(c.amount_mc) filter (where cardinality(roll_reasons) = 0 and cardinality(hold_reasons) = 0)
          over (order by c.amount_mc, c.profile_id) > run_review_over_mc as over_cap
    from checked c
  )
  select c.profile_id, c.name, c.amount_mc, c.order_count,
    case when cardinality(roll_reasons) > 0 then 'roll_over'
      when cardinality(hold_reasons) > 0 or over_cap then 'hold'
      else 'pay' end,
    case when cardinality(roll_reasons) > 0 then roll_reasons
      when over_cap then array['This run''s total is over the limit']
      else hold_reasons end,
    c.order_ids
  from capped c
  order by c.name, c.profile_id;
$function$;

-- Creates this period's payout requests. Does nothing while the switch is off.
create function public.prepare_automatic_payouts(p_role text)
returns jsonb
language plpgsql
set search_path to 'public'
as $function$
declare
  v_row record;
  v_period_end date;
  v_request_id uuid;
  v_pay uuid[] := '{}';
  v_held integer := 0;
  v_rolled integer := 0;
begin
  if p_role is null or p_role not in ('vendor', 'rider') then
    raise exception 'role must be vendor or rider';
  end if;
  if not (select auto_send_enabled from public.payout_settings) then
    return jsonb_build_object('enabled', false, 'pay', '[]'::jsonb, 'held', 0, 'rolled_over', 0);
  end if;

  perform pg_advisory_xact_lock(hashtext('automatic_payouts'));

  -- Lock earnings before reading what's left of them, so a manual request can't claim the same money.
  if p_role = 'vendor' then
    perform 1 from public.vendor_earnings where settlement_status in ('on_hold', 'available') order by id for update;
    v_period_end := (date_trunc('week', now() at time zone 'UTC'))::date - 1;
  else
    perform 1 from public.rider_earnings where settlement_status = 'available' order by id for update;
    v_period_end := (now() at time zone 'UTC')::date;
  end if;

  for v_row in select * from public.preview_automatic_payouts(p_role, now()) loop
    if v_row.decision = 'roll_over' then
      v_rolled := v_rolled + 1;
      continue;
    end if;

    insert into public.payout_requests (
      beneficiary_profile_id, beneficiary_role, request_type, total_amount_mc, requested_note, source, hold_reasons, period_end
    )
    values (
      v_row.profile_id, p_role::public.profile_role,
      (case p_role when 'vendor' then 'vendor_payout' else 'rider_withdrawal' end)::public.payout_request_type,
      v_row.amount_mc,
      case p_role when 'vendor' then 'Automatic weekly payout' else 'Automatic daily payout' end,
      'automatic', v_row.reasons, v_period_end
    )
    on conflict (beneficiary_profile_id, period_end) where source = 'automatic' and status <> 'rejected' do nothing
    returning id into v_request_id;

    -- Already paid or held for this period: the rest waits for the next one.
    if v_request_id is null then
      v_rolled := v_rolled + 1;
      continue;
    end if;

    insert into public.payout_request_items (payout_request_id, vendor_earning_id, rider_earning_id, amount_mc)
    select v_request_id,
      case when p_role = 'vendor' then e.earning_id end,
      case when p_role = 'rider' then e.earning_id end,
      e.amount_mc
    from public._payout_eligible_earnings(p_role, now()) e
    where e.profile_id = v_row.profile_id;

    if p_role = 'vendor' then
      update public.vendor_earnings e
      set settlement_status = 'available', available_at = least(e.available_at, now())
      from public.payout_request_items i
      where i.payout_request_id = v_request_id and i.vendor_earning_id = e.id and e.settlement_status = 'on_hold';
    end if;

    if v_row.decision = 'pay' then
      v_pay := v_pay || v_request_id;
    else
      v_held := v_held + 1;
    end if;
  end loop;

  if v_held > 0 then
    perform public.create_notification(
      p.id, 'Payouts need your review',
      format('%s %s payout%s held for a person to check.', v_held, p_role, case when v_held = 1 then ' is' else 's are' end),
      'payout'
    )
    from public.profiles p where p.role in ('admin', 'super_admin');
  end if;

  return jsonb_build_object('enabled', true, 'pay', to_jsonb(v_pay), 'held', v_held, 'rolled_over', v_rolled);
end;
$function$;

-- The last check before money moves. Everything is looked at again under a lock, and the request can only be claimed once.
create function public.claim_automatic_payout(p_payout_request_id uuid)
returns jsonb
language plpgsql
set search_path to 'public'
as $function$
declare
  v_request public.payout_requests%rowtype;
  v_profile public.profiles%rowtype;
  v_order_ids uuid[];
  v_item_total numeric;
  v_reasons text[];
  v_reference text;
begin
  select * into v_request from public.payout_requests where id = p_payout_request_id for update;
  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if not (select auto_send_enabled from public.payout_settings)
    or v_request.source <> 'automatic'
    or v_request.status <> 'requested'
    or v_request.payout_reference is not null
    or cardinality(v_request.hold_reasons) > 0 then
    return jsonb_build_object('claimed', false, 'reasons', jsonb_build_array('Not open for automatic sending'));
  end if;

  select * into strict v_profile from public.profiles where id = v_request.beneficiary_profile_id for share;

  select coalesce(sum(i.amount_mc), 0), array_agg(coalesce(ve.order_id, re.order_id))
  into v_item_total, v_order_ids
  from public.payout_request_items i
  left join public.vendor_earnings ve on ve.id = i.vendor_earning_id
  left join public.rider_earnings re on re.id = i.rider_earning_id
  where i.payout_request_id = v_request.id;

  v_reasons := public._payout_account_hold_reasons(v_profile.id, v_request.beneficiary_role::text, v_request.total_amount_mc, v_request.id)
    || public._payout_order_hold_reasons(v_request.beneficiary_role::text, v_order_ids);
  if not public._is_payout_verified(v_profile.id, v_request.beneficiary_role::text) then
    v_reasons := v_reasons || 'Not verified'::text;
  end if;
  if v_profile.momo_number is null or v_profile.momo_network is null then
    v_reasons := v_reasons || 'No mobile money number saved'::text;
  end if;
  if v_item_total <> v_request.total_amount_mc then
    v_reasons := v_reasons || 'Total doesn''t match its orders'::text;
  end if;
  if v_request.requested_at < now() - interval '12 hours' then
    v_reasons := v_reasons || 'Was not sent on the day it was prepared'::text;
  end if;

  if cardinality(v_reasons) > 0 then
    update public.payout_requests set hold_reasons = v_reasons where id = v_request.id;
    return jsonb_build_object('claimed', false, 'reasons', to_jsonb(v_reasons));
  end if;

  -- Same reference every time for one request, so Paystack itself refuses a repeat.
  v_reference := 'cbxpo-' || replace(v_request.id::text, '-', '');

  update public.payout_requests
  set status = 'approved', approved_at = now(), payout_reference = v_reference, transfer_status = 'sending',
    admin_note = 'Approved automatically. Sending through Paystack.'
  where id = v_request.id;

  return jsonb_build_object(
    'claimed', true, 'reference', v_reference, 'amount_ghs', v_request.total_amount_mc,
    'profile_id', v_profile.id,
    'name', coalesce(nullif(v_profile.business_name, ''), v_profile.full_name, 'ChopBox Partner'),
    'momo_network', v_profile.momo_network, 'momo_number', v_profile.momo_number,
    'recipient_code', v_profile.paystack_recipient_code
  );
end;
$function$;

-- Super admins can approve, reject and mark payouts paid, the same as admins.
-- Each edit must match the current function exactly once, or the whole migration stops.
create function pg_temp.edit_function(p_function regprocedure, p_old text, p_new text)
returns void
language plpgsql
as $function$
declare
  v_definition text := replace(pg_get_functiondef(p_function), E'\r\n', E'\n');
begin
  if (length(v_definition) - length(replace(v_definition, p_old, ''))) <> length(p_old) then
    raise exception 'expected exactly one match in % for: %', p_function, p_old;
  end if;
  execute replace(v_definition, p_old, p_new);
end;
$function$;

select pg_temp.edit_function(f, $$v_actor.role <> 'admin'$$, $$v_actor.role not in ('admin', 'super_admin')$$)
from unnest(array[
  'public._insert_admin_audit_log(uuid,text,text,uuid,uuid,uuid,jsonb)', 'public.admin_approve_payout(uuid,uuid,text)',
  'public.admin_mark_payout_paid(uuid,uuid,text,text)', 'public.admin_reject_payout(uuid,uuid,text)'
]::regprocedure[]) f;

select pg_temp.edit_function('public._insert_admin_audit_log(uuid,text,text,uuid,uuid,uuid,jsonb)',
  $$quote_literal('admin')$$, $$quote_literal(v_actor.role::text)$$);

-- The live audit table calls its details column payload, so they were being dropped.
select pg_temp.edit_function('public._insert_admin_audit_log(uuid,text,text,uuid,uuid,uuid,jsonb)', $$  v_sql := format($$,
$$  if not v_has_metadata and exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'admin_audit_logs' and column_name = 'payload'
  ) then
    v_columns := array_append(v_columns, 'payload');
    v_values := array_append(v_values, 'coalesce($7, ''{}''::jsonb)');
  end if;

  v_sql := format($$);

select pg_temp.edit_function('public.admin_approve_payout(uuid,uuid,text)', $$  return jsonb_build_object($$,
$$  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'payout_approved',
    p_target_table => 'payout_requests',
    p_target_id => p_payout_request_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => jsonb_build_object(
      'beneficiary_profile_id', v_request.beneficiary_profile_id,
      'total_amount_mc', v_request.total_amount_mc,
      'hold_reasons', v_request.hold_reasons,
      'admin_note', p_admin_note
    )
  );

  return jsonb_build_object($$);

-- Paystack may already be paying this one, so paying it by hand as well would pay twice.
select pg_temp.edit_function('public.admin_mark_payout_paid(uuid,uuid,text,text)',
$$  update public.payout_requests
  set
    status = 'paid',$$,
$$  if nullif(btrim(coalesce(p_payout_reference, '')), '') is null then
    raise exception 'Enter the payment reference before marking this payout paid.';
  end if;

  if v_request.transfer_status in ('sending', 'pending') and p_payout_reference is distinct from v_request.payout_reference then
    raise exception 'Paystack is still working on this payout. Wait for its result before paying by hand.';
  end if;

  update public.payout_requests
  set
    transfer_status = case when v_request.transfer_status in ('sending', 'pending') then 'success' else v_request.transfer_status end,
    status = 'paid',$$);

-- Rejecting puts the money back in their balance, which must not happen while it may be on its way.
select pg_temp.edit_function('public.admin_reject_payout(uuid,uuid,text)', $$  select count(*)$$,
$$  if v_request.transfer_status in ('sending', 'pending') then
    raise exception 'Paystack is still working on this payout. Wait for its result before rejecting it.';
  end if;

  select count(*)$$);

-- Records what Paystack says happened to an automatic transfer.
create function public.record_payout_transfer(p_reference text, p_outcome text, p_note text default null)
returns jsonb
language plpgsql
set search_path to 'public'
as $function$
declare
  v_request public.payout_requests%rowtype;
  v_actor uuid;
begin
  if p_outcome is null or p_outcome not in ('pending', 'success', 'failed') then
    raise exception 'unknown transfer outcome: %', p_outcome;
  end if;

  select * into v_request from public.payout_requests where payout_reference = p_reference and source = 'automatic' for update;
  if not found then
    raise exception 'no automatic payout has reference %', p_reference;
  end if;
  if v_request.status <> 'approved' then
    return jsonb_build_object('payout_request_id', v_request.id, 'status', v_request.status);
  end if;

  if p_outcome = 'success' then
    -- The audit log needs a name against every entry; the note says it was automatic.
    select id into v_actor from public.profiles
    where role in ('admin', 'super_admin') order by role::text, created_at limit 1;
    perform public.admin_mark_payout_paid(v_request.id, v_actor, p_reference, coalesce(p_note, 'Paid automatically. Paystack confirmed it.'));
    update public.payout_requests set paid_by_profile_id = null where id = v_request.id;
  else
    update public.payout_requests
    set transfer_status = p_outcome, admin_note = coalesce(p_note, admin_note)
    where id = v_request.id;
    if p_outcome = 'failed' and v_request.transfer_status is distinct from 'failed' then
      perform public.create_notification(p.id, 'A payout failed', 'Paystack could not send a payout. Open Payouts to sort it out.', 'payout')
      from public.profiles p where p.role in ('admin', 'super_admin');
    end if;
  end if;

  return jsonb_build_object('payout_request_id', v_request.id, 'transfer_status', p_outcome);
end;
$function$;

-- The scheduler proves itself with a secret kept in Vault. No secret exists until automatic payouts are switched on.
create function public.check_payout_process_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(length(p_secret) >= 32 and exists (
    select 1 from vault.decrypted_secrets where name = 'payout_process_secret' and decrypted_secret = p_secret
  ), false);
$function$;

do $grants$
declare
  v_function text;
begin
  foreach v_function in array array[
    '_guard_payout_destination()', '_is_payout_verified(uuid, text)',
    '_payout_account_hold_reasons(uuid, text, numeric, uuid)', '_payout_order_hold_reasons(text, uuid[])',
    '_payout_eligible_earnings(text, timestamptz)', 'preview_automatic_payouts(text, timestamptz)',
    'prepare_automatic_payouts(text)', 'claim_automatic_payout(uuid)', 'record_payout_transfer(text, text, text)',
    'check_payout_process_secret(text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', v_function);
    execute format('grant execute on function public.%s to service_role', v_function);
  end loop;
end;
$grants$;

commit;
