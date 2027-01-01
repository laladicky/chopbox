-- _write_admin_audit_log runs with owner rights and accepts any actor id, so as granted today
-- anyone holding the public app key can forge audit entries. Backend functions use service_role
-- and keep their access.
begin;
revoke all on function public._write_admin_audit_log(uuid, text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public._write_admin_audit_log(uuid, text, text, uuid, jsonb) to service_role;
commit;
