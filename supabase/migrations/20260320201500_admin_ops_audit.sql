begin;

create type public.admin_audit_action_type as enum (
  'order_admin_action',
  'earnings_marked_available',
  'payout_approved',
  'payout_rejected',
  'payout_paid'
);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid not null references public.profiles (id) on delete restrict,
  actor_role public.profile_role not null default 'admin',
  action_type public.admin_audit_action_type not null,
  target_table text not null,
  target_id uuid,
  order_id uuid references public.orders (id) on delete set null,
  payout_request_id uuid references public.payout_requests (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  constraint admin_audit_logs_actor_role_admin_check
    check (actor_role = 'admin')
);

create index idx_admin_audit_logs_created_at
on public.admin_audit_logs (created_at desc);

create index idx_admin_audit_logs_actor_profile_id_created_at
on public.admin_audit_logs (actor_profile_id, created_at desc);

create or replace function public._insert_admin_audit_log(
  p_actor_profile_id uuid,
  p_action_type public.admin_audit_action_type,
  p_target_table text,
  p_target_id uuid default null,
  p_order_id uuid default null,
  p_payout_request_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'admin audit actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'admin audit logging is only allowed for admin actors';
  end if;

  insert into public.admin_audit_logs (
    actor_profile_id,
    actor_role,
    action_type,
    target_table,
    target_id,
    order_id,
    payout_request_id,
    metadata
  )
  values (
    p_actor_profile_id,
    'admin',
    p_action_type,
    p_target_table,
    p_target_id,
    p_order_id,
    p_payout_request_id,
    coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

create or replace function public._audit_admin_order_event()
returns trigger
language plpgsql
as $$
begin
  if new.actor_role = 'admin' and new.actor_profile_id is not null then
    perform public._insert_admin_audit_log(
      p_actor_profile_id => new.actor_profile_id,
      p_action_type => 'order_admin_action',
      p_target_table => 'orders',
      p_target_id => new.order_id,
      p_order_id => new.order_id,
      p_metadata => jsonb_build_object(
        'order_event_id', new.id,
        'event_type', new.event_type,
        'actor_profile_id', new.actor_profile_id,
        'actor_role', new.actor_role,
        'from_status', new.from_status,
        'to_status', new.to_status,
        'changed_at', new.created_at
      ) || coalesce(new.metadata, '{}'::jsonb)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists audit_admin_order_event on public.order_events;
create trigger audit_admin_order_event
after insert on public.order_events
for each row
execute function public._audit_admin_order_event();

create or replace function public.mark_order_earnings_available(
  p_order_id uuid,
  p_actor_profile_id uuid
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_order public.orders%rowtype;
  v_vendor_updated integer := 0;
  v_rider_updated integer := 0;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can mark earnings available for order %', p_order_id;
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id;

  if not found then
    raise exception 'order not found: %', p_order_id;
  end if;

  if v_order.status <> 'delivered' then
    raise exception 'earnings can only be marked available for delivered orders; order % is currently %', p_order_id, v_order.status;
  end if;

  update public.vendor_earnings
  set
    settlement_status = 'available',
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending';

  get diagnostics v_vendor_updated = row_count;

  update public.rider_earnings
  set
    settlement_status = 'available',
    available_at = coalesce(available_at, timezone('utc', now()))
  where order_id = p_order_id
    and settlement_status = 'pending';

  get diagnostics v_rider_updated = row_count;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'earnings_marked_available',
    p_target_table => 'orders',
    p_target_id => p_order_id,
    p_order_id => p_order_id,
    p_metadata => jsonb_build_object(
      'order_status', v_order.status,
      'vendor_profile_id', v_order.vendor_profile_id,
      'rider_profile_id', v_order.rider_profile_id,
      'vendor_earnings_marked_available', v_vendor_updated,
      'rider_earnings_marked_available', v_rider_updated
    )
  );

  return jsonb_build_object(
    'order_id', p_order_id,
    'vendor_earnings_marked_available', v_vendor_updated,
    'rider_earnings_marked_available', v_rider_updated
  );
end;
$$;

create or replace function public.admin_approve_payout(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can approve payout requests';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status <> 'requested' then
    raise exception 'payout request % must be requested before approval; current status is %', p_payout_request_id, v_request.status;
  end if;

  update public.payout_requests
  set
    status = 'approved',
    approved_at = timezone('utc', now()),
    approved_by_profile_id = p_actor_profile_id,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'payout_approved',
    p_target_table => 'payout_requests',
    p_target_id => p_payout_request_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => jsonb_build_object(
      'beneficiary_profile_id', v_request.beneficiary_profile_id,
      'beneficiary_role', v_request.beneficiary_role,
      'request_type', v_request.request_type,
      'total_amount_mc', v_request.total_amount_mc,
      'previous_status', v_request.status,
      'new_status', 'approved',
      'admin_note', p_admin_note
    )
  );

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'approved'
  );
end;
$$;

create or replace function public.admin_reject_payout(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
  v_released_item_count integer := 0;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can reject payout requests';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status not in ('requested', 'approved') then
    raise exception 'payout request % cannot be rejected from status %', p_payout_request_id, v_request.status;
  end if;

  select count(*)
  into v_released_item_count
  from public.payout_request_items
  where payout_request_id = p_payout_request_id;

  update public.payout_requests
  set
    status = 'rejected',
    rejected_at = timezone('utc', now()),
    rejected_by_profile_id = p_actor_profile_id,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  delete from public.payout_request_items
  where payout_request_id = p_payout_request_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'payout_rejected',
    p_target_table => 'payout_requests',
    p_target_id => p_payout_request_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => jsonb_build_object(
      'beneficiary_profile_id', v_request.beneficiary_profile_id,
      'beneficiary_role', v_request.beneficiary_role,
      'request_type', v_request.request_type,
      'total_amount_mc', v_request.total_amount_mc,
      'previous_status', v_request.status,
      'new_status', 'rejected',
      'released_item_count', v_released_item_count,
      'admin_note', p_admin_note
    )
  );

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'rejected'
  );
end;
$$;

create or replace function public.admin_mark_payout_paid(
  p_payout_request_id uuid,
  p_actor_profile_id uuid,
  p_payout_reference text default null,
  p_admin_note text default null
)
returns jsonb
language plpgsql
as $$
declare
  v_actor public.profiles%rowtype;
  v_request public.payout_requests%rowtype;
begin
  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can mark payout requests paid';
  end if;

  select *
  into v_request
  from public.payout_requests
  where id = p_payout_request_id
  for update;

  if not found then
    raise exception 'payout request not found: %', p_payout_request_id;
  end if;

  if v_request.status <> 'approved' then
    raise exception 'payout request % must be approved before payment; current status is %', p_payout_request_id, v_request.status;
  end if;

  update public.payout_requests
  set
    status = 'paid',
    paid_at = timezone('utc', now()),
    paid_by_profile_id = p_actor_profile_id,
    payout_reference = p_payout_reference,
    admin_note = p_admin_note
  where id = p_payout_request_id;

  update public.vendor_earnings ve
  set
    settlement_status = 'settled',
    settled_at = coalesce(ve.settled_at, timezone('utc', now()))
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.vendor_earning_id = ve.id;

  update public.rider_earnings re
  set
    settlement_status = 'settled',
    settled_at = coalesce(re.settled_at, timezone('utc', now()))
  from public.payout_request_items pri
  where pri.payout_request_id = p_payout_request_id
    and pri.rider_earning_id = re.id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'payout_paid',
    p_target_table => 'payout_requests',
    p_target_id => p_payout_request_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => jsonb_build_object(
      'beneficiary_profile_id', v_request.beneficiary_profile_id,
      'beneficiary_role', v_request.beneficiary_role,
      'request_type', v_request.request_type,
      'total_amount_mc', v_request.total_amount_mc,
      'previous_status', v_request.status,
      'new_status', 'paid',
      'payout_reference', p_payout_reference,
      'admin_note', p_admin_note
    )
  );

  return jsonb_build_object(
    'payout_request_id', p_payout_request_id,
    'status', 'paid'
  );
end;
$$;

alter table public.admin_audit_logs enable row level security;
alter table public.admin_audit_logs force row level security;

drop policy if exists admin_audit_logs_select_admin_only on public.admin_audit_logs;
create policy admin_audit_logs_select_admin_only
on public.admin_audit_logs
for select
using (public.is_admin());

commit;
