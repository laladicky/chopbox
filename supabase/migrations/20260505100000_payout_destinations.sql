begin;

alter table public.profiles
  add column if not exists momo_network text,
  add column if not exists momo_number text,
  add column if not exists paystack_recipient_code text;

alter table public.profiles
  drop constraint if exists profiles_momo_network_valid;

alter table public.profiles
  add constraint profiles_momo_network_valid
  check (
    momo_network is null
    or momo_network in ('MTN', 'VODAFONE', 'AIRTELTIGO')
  );

create unique index if not exists profiles_paystack_recipient_code_unique
on public.profiles (paystack_recipient_code)
where paystack_recipient_code is not null;

create or replace function public.update_payout_destination(
  p_momo_network text,
  p_momo_number text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile_id uuid := auth.uid();
  v_network text;
  v_number text;
  v_updated public.profiles%rowtype;
begin
  if v_profile_id is null then
    raise exception 'Authentication required';
  end if;

  v_network := upper(btrim(coalesce(p_momo_network, '')));
  v_network := case v_network
    when 'VOD' then 'VODAFONE'
    when 'ATL' then 'AIRTELTIGO'
    when 'AIRTEL TIGO' then 'AIRTELTIGO'
    else v_network
  end;

  if v_network not in ('MTN', 'VODAFONE', 'AIRTELTIGO') then
    raise exception 'momo_network must be one of MTN, VODAFONE, or AIRTELTIGO';
  end if;

  v_number := nullif(regexp_replace(coalesce(p_momo_number, ''), '\D', '', 'g'), '');

  if v_number is null or length(v_number) < 9 or length(v_number) > 15 then
    raise exception 'momo_number must be a valid mobile money number';
  end if;

  update public.profiles
  set
    momo_network = v_network,
    momo_number = v_number,
    paystack_recipient_code = case
      when momo_network is distinct from v_network
        or momo_number is distinct from v_number
      then null
      else paystack_recipient_code
    end,
    updated_at = timezone('utc', now())
  where id = v_profile_id
    and role in ('vendor', 'rider')
  returning *
  into v_updated;

  if not found then
    raise exception 'Only vendor and rider profiles can update payout destinations';
  end if;

  return jsonb_build_object(
    'profile_id', v_updated.id,
    'momo_network', v_updated.momo_network,
    'momo_number', v_updated.momo_number,
    'paystack_recipient_code', v_updated.paystack_recipient_code
  );
end;
$$;

revoke all on function public.update_payout_destination(text, text) from public;
grant execute on function public.update_payout_destination(text, text) to authenticated;

commit;
