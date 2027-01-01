-- Students pay a flat delivery fee that goes entirely to the rider.
-- ChopBox's commission is 10% of the food only. Existing orders keep their locked terms.
insert into public.operational_settings (setting_key, label, description, value_integer)
values (
  'delivery_fee_mc',
  'Delivery fee (MC)',
  'Flat delivery fee charged on every new order and paid in full to the rider.',
  10
);

-- Settings are admin-only, so checkout reads just the fee through this function.
create function public.get_delivery_fee_mc()
returns integer
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.get_operational_setting_int('delivery_fee_mc', 10);
$$;

alter table public.orders alter column platform_fee_rate set default 0.10;

-- Patch the live function in place; abort if an expected line is missing.
do $patch$
declare
  v_def text := pg_get_functiondef('public._initialize_order_settlement_internal(uuid)'::regprocedure);
  v_change text[];
begin
  foreach v_change slice 1 in array array[
    array[
      'v_gross := round(v_order.total_amount_mc, 2);',
      E'-- Food only: the delivery fee belongs to the rider.\n  v_gross := round(v_order.subtotal_mc, 2);'
    ],
    array[
      'coalesce(v_order.platform_fee_rate, 0.05)',
      'coalesce(v_order.platform_fee_rate, 0.10)'
    ]
  ] loop
    if (length(v_def) - length(replace(v_def, v_change[1], ''))) <> length(v_change[1]) then
      raise exception 'expected exactly one match for: %', v_change[1];
    end if;
    v_def := replace(v_def, v_change[1], v_change[2]);
  end loop;
  execute v_def;
end;
$patch$;
