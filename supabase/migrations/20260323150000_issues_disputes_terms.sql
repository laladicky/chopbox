begin;

alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text;

create table if not exists public.order_issues (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  issue_type text not null,
  description text,
  status text not null default 'open',
  reported_by_profile_id uuid not null references public.profiles(id) on delete restrict,
  vendor_profile_id uuid references public.profiles(id) on delete set null,
  rider_profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  resolved_at timestamptz,
  resolution_note text,
  admin_actor_profile_id uuid references public.profiles(id) on delete set null,
  constraint order_issues_issue_type_check
    check (issue_type in ('wrong_item', 'missing_item', 'not_delivered', 'poor_quality', 'other')),
  constraint order_issues_status_check
    check (status in ('open', 'in_review', 'resolved', 'rejected'))
);

create index if not exists idx_order_issues_order_id
on public.order_issues (order_id, created_at desc);

create index if not exists idx_order_issues_status_created_at
on public.order_issues (status, created_at desc);

create index if not exists idx_order_issues_vendor_status
on public.order_issues (vendor_profile_id, status, created_at desc);

create index if not exists idx_order_issues_rider_status
on public.order_issues (rider_profile_id, status, created_at desc);

create index if not exists idx_order_issues_reported_by_created_at
on public.order_issues (reported_by_profile_id, created_at desc);

create unique index if not exists order_issues_one_active_per_reporter_order
on public.order_issues (order_id, reported_by_profile_id)
where status in ('open', 'in_review');

alter table public.order_issues enable row level security;
alter table public.order_issues force row level security;

drop policy if exists order_issues_select_visible_to_related_profiles on public.order_issues;
create policy order_issues_select_visible_to_related_profiles
on public.order_issues
for select
using (
  public.is_admin()
  or reported_by_profile_id = auth.uid()
  or vendor_profile_id = auth.uid()
  or rider_profile_id = auth.uid()
  or exists (
    select 1
    from public.orders
    where orders.id = order_issues.order_id
      and orders.student_profile_id = auth.uid()
  )
);

create or replace function public.report_order_issue(
  p_order_id uuid,
  p_issue_type text,
  p_description text,
  p_reported_by_profile_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_existing public.order_issues%rowtype;
  v_issue public.order_issues%rowtype;
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
begin
  if p_order_id is null then
    raise exception 'order_id is required';
  end if;

  if p_reported_by_profile_id is null then
    raise exception 'reported_by_profile_id is required';
  end if;

  if p_issue_type not in ('wrong_item', 'missing_item', 'not_delivered', 'poor_quality', 'other') then
    raise exception 'issue_type is invalid';
  end if;

  if v_description is not null and char_length(v_description) > 500 then
    raise exception 'Issue description must be 500 characters or fewer.';
  end if;

  select *
  into v_order
  from public.orders
  where id = p_order_id;

  if not found then
    raise exception 'Order not found.';
  end if;

  if v_order.student_profile_id <> p_reported_by_profile_id then
    raise exception 'You can only report issues for your own order.';
  end if;

  select *
  into v_existing
  from public.order_issues
  where order_id = p_order_id
    and reported_by_profile_id = p_reported_by_profile_id
    and status in ('open', 'in_review')
  order by created_at desc
  limit 1;

  if found then
    raise exception 'An active issue is already open for this order.';
  end if;

  insert into public.order_issues (
    order_id,
    issue_type,
    description,
    status,
    reported_by_profile_id,
    vendor_profile_id,
    rider_profile_id,
    created_at,
    updated_at
  )
  values (
    p_order_id,
    p_issue_type,
    v_description,
    'open',
    p_reported_by_profile_id,
    v_order.vendor_profile_id,
    v_order.rider_profile_id,
    timezone('utc', now()),
    timezone('utc', now())
  )
  returning *
  into v_issue;

  return jsonb_build_object(
    'id', v_issue.id,
    'order_id', v_issue.order_id,
    'issue_type', v_issue.issue_type,
    'status', v_issue.status,
    'created_at', v_issue.created_at
  );
exception
  when unique_violation then
    raise exception 'An active issue is already open for this order.';
end;
$$;

create or replace function public.admin_update_order_issue(
  p_issue_id uuid,
  p_actor_profile_id uuid,
  p_status text,
  p_resolution_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.profiles%rowtype;
  v_issue public.order_issues%rowtype;
  v_resolution_note text := nullif(btrim(coalesce(p_resolution_note, '')), '');
begin
  if p_issue_id is null then
    raise exception 'issue_id is required';
  end if;

  if p_actor_profile_id is null then
    raise exception 'actor_profile_id is required';
  end if;

  if p_status not in ('open', 'in_review', 'resolved', 'rejected') then
    raise exception 'issue status is invalid';
  end if;

  if v_resolution_note is not null and char_length(v_resolution_note) > 500 then
    raise exception 'Resolution note must be 500 characters or fewer.';
  end if;

  select *
  into v_actor
  from public.profiles
  where id = p_actor_profile_id;

  if not found then
    raise exception 'actor profile not found: %', p_actor_profile_id;
  end if;

  if v_actor.role <> 'admin' then
    raise exception 'only admin can update order issues';
  end if;

  select *
  into v_issue
  from public.order_issues
  where id = p_issue_id
  for update;

  if not found then
    raise exception 'order issue not found: %', p_issue_id;
  end if;

  if v_issue.status = p_status
    and coalesce(v_issue.resolution_note, '') = coalesce(v_resolution_note, '') then
    return jsonb_build_object(
      'id', v_issue.id,
      'status', v_issue.status,
      'updated', false
    );
  end if;

  update public.order_issues
  set
    status = p_status,
    resolution_note = v_resolution_note,
    admin_actor_profile_id = p_actor_profile_id,
    resolved_at = case
      when p_status in ('resolved', 'rejected') then timezone('utc', now())
      else null
    end,
    updated_at = timezone('utc', now())
  where id = p_issue_id;

  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => 'order_admin_action',
    p_target_table => 'order_issues',
    p_target_id => p_issue_id,
    p_metadata => jsonb_build_object(
      'admin_action', 'update_order_issue',
      'order_issue_id', p_issue_id,
      'order_id', v_issue.order_id,
      'previous_status', v_issue.status,
      'new_status', p_status,
      'previous_resolution_note', v_issue.resolution_note,
      'new_resolution_note', v_resolution_note
    )
  );

  return jsonb_build_object(
    'id', p_issue_id,
    'status', p_status,
    'updated', true
  );
end;
$$;

commit;
