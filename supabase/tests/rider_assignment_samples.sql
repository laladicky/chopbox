-- Sample rider assignment and delivery hardening tests.
-- Replace UUID placeholders with fixture IDs from your test database.

begin;

-- Valid assignment by the vendor when the order is ready_for_pickup
select public.assign_rider_to_order(
  p_order_id => '00000000-0000-0000-0000-000000000801',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_rider_profile_id => '00000000-0000-0000-0000-000000000601',
  p_note => 'Assigning rider'
);

-- Valid rider-side progress by the assigned rider up to in_transit
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000801',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'picked_up'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000801',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'in_transit'
);

-- Invalid: second assignment should fail
-- select public.assign_rider_to_order(
--   p_order_id => '00000000-0000-0000-0000-000000000801',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_rider_profile_id => '00000000-0000-0000-0000-000000000602'
-- );

-- Invalid: a different vendor cannot assign a rider to someone else's order.
-- select public.assign_rider_to_order(
--   p_order_id => '00000000-0000-0000-0000-000000000805',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000502',
--   p_rider_profile_id => '00000000-0000-0000-0000-000000000601'
-- );

-- Invalid: vendor cannot assign a non-rider profile
-- select public.assign_rider_to_order(
--   p_order_id => '00000000-0000-0000-0000-000000000802',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_rider_profile_id => '00000000-0000-0000-0000-000000000701'
-- );

-- Invalid: unassigned rider cannot continue the order
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000803',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000602',
--   p_next_status => 'picked_up'
-- );

-- Invalid: even the assigned rider cannot jump straight to delivered.
-- They must go through the dedicated PIN confirmation flow after in_transit.
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000806',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_next_status => 'delivered'
-- );

-- Invalid: assignment before ready_for_pickup should fail
-- select public.assign_rider_to_order(
--   p_order_id => '00000000-0000-0000-0000-000000000804',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_rider_profile_id => '00000000-0000-0000-0000-000000000601'
-- );

rollback;
