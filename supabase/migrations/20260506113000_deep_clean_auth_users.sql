begin;

create temp table tmp_deep_clean_auth_users (
  id uuid primary key
) on commit drop;

insert into tmp_deep_clean_auth_users (id)
values ('133afb95-bb70-43fe-9e2d-a969d9746305'::uuid)
on conflict do nothing;

insert into tmp_deep_clean_auth_users (id)
select p.id
from public.profiles p
where p.full_name in ('Kamil', 'Paul Barku', 'Sasa Nkunim', 'Ghost')
   or p.business_name in ('Kamil', 'Paul Barku', 'Sasa Nkunim', 'Ghost')
on conflict do nothing;

delete from tmp_deep_clean_auth_users t
using public.profiles p
where p.id = t.id
  and (
    p.full_name = 'Jefferson William Brown'
    or p.business_name = 'Oraios'
    or lower(coalesce(p.business_name, '')) = 'oraios'
  );

delete from tmp_deep_clean_auth_users t
using auth.users u
where u.id = t.id
  and lower(u.email) = 'support@chopbox.club';

delete from public.payout_request_items pri
where pri.payout_request_id in (
    select pr.id
    from public.payout_requests pr
    join tmp_deep_clean_auth_users t on t.id = pr.beneficiary_profile_id
  )
  or pri.vendor_earning_id in (
    select ve.id
    from public.vendor_earnings ve
    join tmp_deep_clean_auth_users t on t.id = ve.vendor_profile_id
  )
  or pri.rider_earning_id in (
    select re.id
    from public.rider_earnings re
    join tmp_deep_clean_auth_users t on t.id = re.rider_profile_id
  )
  or pri.vendor_earning_id in (
    select ve.id
    from public.vendor_earnings ve
    join public.orders o on o.id = ve.order_id
    join tmp_deep_clean_auth_users t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  )
  or pri.rider_earning_id in (
    select re.id
    from public.rider_earnings re
    join public.orders o on o.id = re.order_id
    join tmp_deep_clean_auth_users t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  );

delete from public.payout_requests pr
using tmp_deep_clean_auth_users t
where pr.beneficiary_profile_id = t.id;

update public.payout_requests pr
set
  approved_by_profile_id = case
    when approved_by_profile_id in (select id from tmp_deep_clean_auth_users) then null
    else approved_by_profile_id
  end,
  rejected_by_profile_id = case
    when rejected_by_profile_id in (select id from tmp_deep_clean_auth_users) then null
    else rejected_by_profile_id
  end,
  paid_by_profile_id = case
    when paid_by_profile_id in (select id from tmp_deep_clean_auth_users) then null
    else paid_by_profile_id
  end
where pr.approved_by_profile_id in (select id from tmp_deep_clean_auth_users)
   or pr.rejected_by_profile_id in (select id from tmp_deep_clean_auth_users)
   or pr.paid_by_profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.rider_earnings re
where re.rider_profile_id in (select id from tmp_deep_clean_auth_users)
   or re.order_id in (
    select o.id
    from public.orders o
    join tmp_deep_clean_auth_users t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  );

delete from public.vendor_earnings ve
where ve.vendor_profile_id in (select id from tmp_deep_clean_auth_users)
   or ve.order_id in (
    select o.id
    from public.orders o
    join tmp_deep_clean_auth_users t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  );

delete from public.wallet_ledger wl
using public.wallet_accounts wa,
  tmp_deep_clean_auth_users t
where wl.wallet_account_id = wa.id
  and wa.profile_id = t.id;

delete from public.payment_transactions pt
using tmp_deep_clean_auth_users t
where pt.profile_id = t.id;

update public.wallet_transfers wt
set initiated_by_profile_id = null
where wt.initiated_by_profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.wallet_ledger wl
where wl.transfer_id in (
  select wt.id
  from public.wallet_transfers wt
  join public.wallet_accounts from_wa on from_wa.id = wt.from_wallet_account_id
  join public.wallet_accounts to_wa on to_wa.id = wt.to_wallet_account_id
  join tmp_deep_clean_auth_users t
    on t.id = from_wa.profile_id
    or t.id = to_wa.profile_id
);

delete from public.wallet_transfers wt
using public.wallet_accounts from_wa,
  public.wallet_accounts to_wa,
  tmp_deep_clean_auth_users t
where from_wa.id = wt.from_wallet_account_id
  and to_wa.id = wt.to_wallet_account_id
  and (
    from_wa.profile_id = t.id
    or to_wa.profile_id = t.id
  );

update public.order_events oe
set actor_profile_id = null
where oe.actor_profile_id in (select id from tmp_deep_clean_auth_users);

update public.orders o
set rider_profile_id = null
where o.rider_profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.admin_audit_logs aal
using tmp_deep_clean_auth_users t
where aal.actor_profile_id = t.id;

update public.order_issues oi
set
  vendor_profile_id = case
    when vendor_profile_id in (select id from tmp_deep_clean_auth_users) then null
    else vendor_profile_id
  end,
  rider_profile_id = case
    when rider_profile_id in (select id from tmp_deep_clean_auth_users) then null
    else rider_profile_id
  end,
  admin_actor_profile_id = case
    when admin_actor_profile_id in (select id from tmp_deep_clean_auth_users) then null
    else admin_actor_profile_id
  end
where oi.vendor_profile_id in (select id from tmp_deep_clean_auth_users)
   or oi.rider_profile_id in (select id from tmp_deep_clean_auth_users)
   or oi.admin_actor_profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.order_issues oi
where oi.reported_by_profile_id in (select id from tmp_deep_clean_auth_users)
   or oi.order_id in (
    select o.id
    from public.orders o
    join tmp_deep_clean_auth_users t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  );

delete from public.orders o
using tmp_deep_clean_auth_users t
where o.student_profile_id = t.id
   or o.vendor_profile_id = t.id;

update public.operational_settings os
set updated_by_profile_id = null
where os.updated_by_profile_id in (select id from tmp_deep_clean_auth_users);

update public.vendor_applications va
set linked_profile_id = null
where va.linked_profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.riders r
where r.profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.vendors v
where v.profile_id in (select id from tmp_deep_clean_auth_users);

delete from public.profiles p
where p.id in (select id from tmp_deep_clean_auth_users);

do $$
begin
  if to_regclass('auth.identities') is not null then
    delete from auth.identities i
    where i.user_id::text in (select id::text from tmp_deep_clean_auth_users);
  end if;

  if to_regclass('auth.sessions') is not null then
    delete from auth.sessions s
    where s.user_id::text in (select id::text from tmp_deep_clean_auth_users);
  end if;

  if to_regclass('auth.refresh_tokens') is not null then
    delete from auth.refresh_tokens rt
    where rt.user_id::text in (select id::text from tmp_deep_clean_auth_users);
  end if;

  if to_regclass('auth.mfa_factors') is not null then
    delete from auth.mfa_factors mf
    where mf.user_id::text in (select id::text from tmp_deep_clean_auth_users);
  end if;

  if to_regclass('auth.one_time_tokens') is not null then
    delete from auth.one_time_tokens ott
    where ott.user_id::text in (select id::text from tmp_deep_clean_auth_users);
  end if;
end;
$$;

delete from auth.users u
where u.id in (select id from tmp_deep_clean_auth_users)
  and lower(u.email) <> 'support@chopbox.club';

commit;
