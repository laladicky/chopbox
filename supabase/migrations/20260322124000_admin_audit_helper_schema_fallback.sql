begin;

create or replace function public._insert_admin_audit_log(
  p_actor_profile_id uuid,
  p_action_type text,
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
  v_has_action_type boolean;
  v_has_action boolean;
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

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'admin_audit_logs'
      and column_name = 'action_type'
  )
  into v_has_action_type;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'admin_audit_logs'
      and column_name = 'action'
  )
  into v_has_action;

  if v_has_action_type then
    execute $sql$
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
      values ($1, 'admin', $2::public.admin_audit_action_type, $3, $4, $5, $6, coalesce($7, '{}'::jsonb))
    $sql$
    using
      p_actor_profile_id,
      p_action_type,
      p_target_table,
      p_target_id,
      p_order_id,
      p_payout_request_id,
      p_metadata;

    return;
  end if;

  if v_has_action then
    execute $sql$
      insert into public.admin_audit_logs (
        actor_profile_id,
        actor_role,
        action,
        target_table,
        target_id,
        order_id,
        payout_request_id,
        metadata
      )
      values ($1, 'admin', $2, $3, $4, $5, $6, coalesce($7, '{}'::jsonb))
    $sql$
    using
      p_actor_profile_id,
      p_action_type,
      p_target_table,
      p_target_id,
      p_order_id,
      p_payout_request_id,
      p_metadata;

    return;
  end if;

  raise exception 'admin_audit_logs is missing both action_type and action columns';
end;
$$;

commit;
