-- Sample earnings foundation tests.
-- Replace UUID placeholders with fixture IDs from your test database.

begin;

-- Successful delivery confirmation should create vendor and rider earnings once.
-- Replace '123456' with the generated delivery PIN from the in_transit step.
select public.confirm_order_delivery_with_pin(
  p_order_id => '00000000-0000-0000-0000-000000001001',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_delivery_pin => '123456'
);

-- Check the created earnings rows.
-- There should be one vendor earnings row for this delivered order.
select *
from public.vendor_earnings
where order_id = '00000000-0000-0000-0000-000000001001';

-- There should be one rider earnings row for this delivered order
-- when the order had a rider and a positive delivery fee.
select *
from public.rider_earnings
where order_id = '00000000-0000-0000-0000-000000001001';

-- Invalid: retrying the same delivery confirmation should fail
-- and must not create duplicate earnings.
-- select public.confirm_order_delivery_with_pin(
--   p_order_id => '00000000-0000-0000-0000-000000001001',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_delivery_pin => '123456'
-- );

-- Mark earnings available with an admin actor.
select public.mark_order_earnings_available(
  p_order_id => '00000000-0000-0000-0000-000000001001',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000901'
);

-- Valid safety behavior: marking available a second time should change nothing.
select public.mark_order_earnings_available(
  p_order_id => '00000000-0000-0000-0000-000000001001',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000901'
);

-- Invalid: earnings helper should reject a non-delivered order.
-- This proves earnings are tied to successful delivery.
-- select public._create_order_earnings(
--   p_order_id => '00000000-0000-0000-0000-000000001002'
-- );

-- Invalid: cancelled order cannot create earnings.
-- select public._create_order_earnings(
--   p_order_id => '00000000-0000-0000-0000-000000001003'
-- );

-- Invalid: delivery_failed order cannot create earnings.
-- select public._create_order_earnings(
--   p_order_id => '00000000-0000-0000-0000-000000001004'
-- );

-- Invalid: non-admin cannot mark earnings available.
-- select public.mark_order_earnings_available(
--   p_order_id => '00000000-0000-0000-0000-000000001002',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501'
-- );

rollback;
