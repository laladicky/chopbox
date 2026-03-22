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
  v_has_actor_role boolean;
  v_has_action_type boolean;
  v_has_action boolean;
  v_has_order_id boolean;
  v_has_payout_request_id boolean;
  v_has_metadata boolean;
  v_has_action_enum boolean;
  v_columns text[] := array['actor_profile_id'];
  v_values text[] := array['$1'];
  v_sql text;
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
      and column_name = 'actor_role'
  )
  into v_has_actor_role;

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

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'admin_audit_logs'
      and column_name = 'order_id'
  )
  into v_has_order_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'admin_audit_logs'
      and column_name = 'payout_request_id'
  )
  into v_has_payout_request_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'admin_audit_logs'
      and column_name = 'metadata'
  )
  into v_has_metadata;

  select exists (
    select 1
    from pg_type
    where typnamespace = 'public'::regnamespace
      and typname = 'admin_audit_action_type'
  )
  into v_has_action_enum;

  if v_has_actor_role then
    v_columns := array_append(v_columns, 'actor_role');
    v_values := array_append(v_values, quote_literal('admin'));
  end if;

  if v_has_action_type then
    v_columns := array_append(v_columns, 'action_type');
    v_values := array_append(
      v_values,
      case
        when v_has_action_enum then '$2::public.admin_audit_action_type'
        else '$2'
      end
    );
  elsif v_has_action then
    v_columns := array_append(v_columns, 'action');
    v_values := array_append(v_values, '$2');
  else
    raise exception 'admin_audit_logs is missing both action_type and action columns';
  end if;

  v_columns := array_append(v_columns, 'target_table');
  v_values := array_append(v_values, '$3');

  v_columns := array_append(v_columns, 'target_id');
  v_values := array_append(v_values, '$4');

  if v_has_order_id then
    v_columns := array_append(v_columns, 'order_id');
    v_values := array_append(v_values, '$5');
  end if;

  if v_has_payout_request_id then
    v_columns := array_append(v_columns, 'payout_request_id');
    v_values := array_append(v_values, '$6');
  end if;

  if v_has_metadata then
    v_columns := array_append(v_columns, 'metadata');
    v_values := array_append(v_values, 'coalesce($7, ''{}''::jsonb)');
  end if;

  v_sql := format(
    'insert into public.admin_audit_logs (%s) values (%s)',
    array_to_string(v_columns, ', '),
    array_to_string(v_values, ', ')
  );

  execute v_sql
  using
    p_actor_profile_id,
    p_action_type,
    p_target_table,
    p_target_id,
    p_order_id,
    p_payout_request_id,
    p_metadata;
end;
$$;

commit;
