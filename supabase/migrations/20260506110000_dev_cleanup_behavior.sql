begin;

do $$
declare
  v_constraint_name text;
begin
  select c.conname
  into v_constraint_name
  from pg_constraint c
  join pg_attribute a
    on a.attrelid = c.conrelid
   and a.attnum = any(c.conkey)
  where c.conrelid = 'public.orders'::regclass
    and c.confrelid = 'public.profiles'::regclass
    and c.contype = 'f'
    and a.attname = 'rider_profile_id'
  limit 1;

  if v_constraint_name is not null then
    execute format('alter table public.orders drop constraint %I', v_constraint_name);
  end if;

  alter table public.orders
    add constraint orders_rider_profile_id_fkey
    foreign key (rider_profile_id)
    references public.profiles (id)
    on delete set null;
end;
$$;

do $$
declare
  v_constraint_name text;
begin
  select c.conname
  into v_constraint_name
  from pg_constraint c
  join pg_attribute a
    on a.attrelid = c.conrelid
   and a.attnum = any(c.conkey)
  where c.conrelid = 'public.admin_audit_logs'::regclass
    and c.confrelid = 'public.profiles'::regclass
    and c.contype = 'f'
    and a.attname = 'actor_profile_id'
  limit 1;

  if v_constraint_name is not null then
    execute format('alter table public.admin_audit_logs drop constraint %I', v_constraint_name);
  end if;

  alter table public.admin_audit_logs
    add constraint admin_audit_logs_actor_profile_id_fkey
    foreign key (actor_profile_id)
    references public.profiles (id)
    on delete cascade;
end;
$$;

create temp table tmp_dev_cleanup_profiles (
  id uuid primary key
) on commit drop;

insert into tmp_dev_cleanup_profiles (id)
values
  ('48decb20-7d29-464b-84e8-ab782113216a'::uuid),
  ('133afb95-bb70-43fe-9e2d-a969d9746305'::uuid)
on conflict do nothing;

insert into tmp_dev_cleanup_profiles (id)
select p.id
from public.profiles p
where p.full_name = 'Paul Barku'
   or p.business_name = 'Paul Barku'
on conflict do nothing;

delete from tmp_dev_cleanup_profiles t
using public.profiles p
where p.id = t.id
  and (
    p.full_name = 'Jefferson William Brown'
    or p.business_name = 'Oraios'
    or lower(coalesce(p.business_name, '')) = 'oraios'
  );

delete from tmp_dev_cleanup_profiles t
using auth.users u
where u.id = t.id
  and lower(u.email) = 'support@chopbox.club';

delete from public.payout_request_items pri
where pri.payout_request_id in (
    select pr.id
    from public.payout_requests pr
    join tmp_dev_cleanup_profiles t on t.id = pr.beneficiary_profile_id
  )
  or pri.vendor_earning_id in (
    select ve.id
    from public.vendor_earnings ve
    join tmp_dev_cleanup_profiles t on t.id = ve.vendor_profile_id
  )
  or pri.rider_earning_id in (
    select re.id
    from public.rider_earnings re
    join tmp_dev_cleanup_profiles t on t.id = re.rider_profile_id
  )
  or pri.vendor_earning_id in (
    select ve.id
    from public.vendor_earnings ve
    join public.orders o on o.id = ve.order_id
    join tmp_dev_cleanup_profiles t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  )
  or pri.rider_earning_id in (
    select re.id
    from public.rider_earnings re
    join public.orders o on o.id = re.order_id
    join tmp_dev_cleanup_profiles t
      on t.id = o.student_profile_id
      or t.id = o.vendor_profile_id
  );

delete from public.payout_requests pr
using tmp_dev_cleanup_profiles t
where pr.beneficiary_profile_id = t.id;

update public.payout_requests pr
set
  approved_by_profile_id = case
    when approved_by_profile_id in (select id from tmp_dev_cleanup_profiles) then null
    else approved_by_profile_id
  end,
  rejected_by_profile_id = case
    when rejected_by_profile_id in (select id from tmp_dev_cleanup_profiles) then null
    else rejected_by_profile_id
  end,
  paid_by_profile_id = case
    when paid_by_profile_id in (select id from tmp_dev_cleanup_profiles) then null
    else paid_by_profile_id
  end
where pr.approved_by_profile_id in (select id from tmp_dev_cleanup_profiles)
   or pr.rejected_by_profile_id in (select id from tmp_dev_cleanup_profiles)
   or pr.paid_by_profile_id in (select id from tmp_dev_cleanup_profiles);

delete from public.rider_earnings re
using tmp_dev_cleanup_profiles t
where re.rider_profile_id = t.id;

delete from public.vendor_earnings ve
using tmp_dev_cleanup_profiles t
where ve.vendor_profile_id = t.id;

update public.orders o
set rider_profile_id = null
from tmp_dev_cleanup_profiles t
where o.rider_profile_id = t.id;

update public.wallet_transfers wt
set initiated_by_profile_id = null
from tmp_dev_cleanup_profiles t
where wt.initiated_by_profile_id = t.id;

delete from public.wallet_ledger wl
using public.wallet_accounts wa,
  tmp_dev_cleanup_profiles t
where wl.wallet_account_id = wa.id
  and wa.profile_id = t.id;

delete from public.payment_transactions pt
using tmp_dev_cleanup_profiles t
where pt.profile_id = t.id;

update public.order_events oe
set actor_profile_id = null
from tmp_dev_cleanup_profiles t
where oe.actor_profile_id = t.id;

update public.order_issues oi
set
  vendor_profile_id = case
    when vendor_profile_id in (select id from tmp_dev_cleanup_profiles) then null
    else vendor_profile_id
  end,
  rider_profile_id = case
    when rider_profile_id in (select id from tmp_dev_cleanup_profiles) then null
    else rider_profile_id
  end,
  admin_actor_profile_id = case
    when admin_actor_profile_id in (select id from tmp_dev_cleanup_profiles) then null
    else admin_actor_profile_id
  end
where oi.vendor_profile_id in (select id from tmp_dev_cleanup_profiles)
   or oi.rider_profile_id in (select id from tmp_dev_cleanup_profiles)
   or oi.admin_actor_profile_id in (select id from tmp_dev_cleanup_profiles);

delete from public.order_issues oi
using tmp_dev_cleanup_profiles t
where oi.reported_by_profile_id = t.id;

delete from public.orders o
using tmp_dev_cleanup_profiles t
where o.student_profile_id = t.id
   or o.vendor_profile_id = t.id;

update public.operational_settings os
set updated_by_profile_id = null
from tmp_dev_cleanup_profiles t
where os.updated_by_profile_id = t.id;

update public.vendor_applications va
set linked_profile_id = null
from tmp_dev_cleanup_profiles t
where va.linked_profile_id = t.id;

delete from public.riders r
using tmp_dev_cleanup_profiles t
where r.profile_id = t.id;

delete from public.vendors v
using tmp_dev_cleanup_profiles t
where v.profile_id = t.id;

delete from public.profiles p
using tmp_dev_cleanup_profiles t
where p.id = t.id;

commit;
