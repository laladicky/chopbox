-- NOT RUN YET: waits for the owner's yes.
-- Lets super admins run the four order and complaint actions that only "admin" can run today,
-- and stops people outside the backend from calling the complaint function directly.
-- After running it: move this file to supabase/migrations and change ADMIN_ONLY to ANY_ADMIN in src/lib/adminActions.js.
begin;

do $change$
declare
  v_function regprocedure;
  v_definition text;
  v_old constant text := 'if v_actor.role <> ''admin'' then';
begin
  foreach v_function in array array[
    'public.admin_flag_order_attention(uuid,uuid,boolean,text)',
    'public.admin_release_rider_claim(uuid,uuid,text)',
    'public.admin_override_order_status(uuid,uuid,public.order_status,text,text,jsonb)',
    'public.admin_update_order_issue(uuid,uuid,text,text)'
  ]::regprocedure[] loop
    v_definition := pg_get_functiondef(v_function);
    if length(v_definition) - length(replace(v_definition, v_old, '')) <> length(v_old) then
      raise exception 'expected exactly one role check in %', v_function;
    end if;
    execute replace(v_definition, v_old, 'if v_actor.role not in (''admin'', ''super_admin'') then');
  end loop;
end;
$change$;

-- It trusts the admin id it is given, so only the backend (which checks who is signed in) may call it.
revoke all on function public.admin_update_order_issue(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_update_order_issue(uuid, uuid, text, text) to service_role;

commit;
