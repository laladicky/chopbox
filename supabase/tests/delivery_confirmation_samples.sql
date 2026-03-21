-- Sample delivery PIN confirmation tests.
-- Replace UUID placeholders with fixture IDs from your test database.

begin;

-- Setup flow: order moves to in_transit, which generates a delivery PIN.
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000901',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'in_transit'
);

-- Valid: assigned rider confirms delivery with the correct PIN.
-- Replace '123456' with the generated PIN returned by the in_transit transition.
select public.confirm_order_delivery_with_pin(
  p_order_id => '00000000-0000-0000-0000-000000000901',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_delivery_pin => '123456'
);

-- Invalid: wrong PIN should fail.
-- select public.confirm_order_delivery_with_pin(
--   p_order_id => '00000000-0000-0000-0000-000000000902',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_delivery_pin => '000000'
-- );

-- Invalid: unassigned rider cannot confirm delivery.
-- select public.confirm_order_delivery_with_pin(
--   p_order_id => '00000000-0000-0000-0000-000000000903',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000602',
--   p_delivery_pin => '123456'
-- );

-- Invalid: expired PIN should fail.
-- select public.confirm_order_delivery_with_pin(
--   p_order_id => '00000000-0000-0000-0000-000000000904',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_delivery_pin => '123456'
-- );

-- Invalid: PIN cannot be reused after successful delivery.
-- This also protects against double-capturing reserved credits.
-- select public.confirm_order_delivery_with_pin(
--   p_order_id => '00000000-0000-0000-0000-000000000901',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_delivery_pin => '123456'
-- );

rollback;
