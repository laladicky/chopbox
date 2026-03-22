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
begin
  perform public._insert_admin_audit_log(
    p_actor_profile_id => p_actor_profile_id,
    p_action_type => p_action_type::public.admin_audit_action_type,
    p_target_table => p_target_table,
    p_target_id => p_target_id,
    p_order_id => p_order_id,
    p_payout_request_id => p_payout_request_id,
    p_metadata => p_metadata
  );
end;
$$;

commit;
