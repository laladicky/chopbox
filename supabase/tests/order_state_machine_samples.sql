-- Sample order state machine v2 tests for manual or CI adaptation.
-- Replace the UUID placeholders with fixture IDs from your test database.

begin;

-- Valid vendor flow: placed -> accepted -> preparing -> ready_for_pickup
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000401',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'accepted',
  p_note => 'Vendor accepted'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000401',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'preparing'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000401',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'ready_for_pickup'
);

select public.assign_rider_to_order(
  p_order_id => '00000000-0000-0000-0000-000000000401',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_rider_profile_id => '00000000-0000-0000-0000-000000000601'
);

-- Valid rider flow: rider_assigned -> picked_up -> in_transit
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000401',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'picked_up'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000401',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'in_transit'
);

-- Valid cancellation: student can cancel while still placed
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000402',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000701',
  p_next_status => 'cancelled'
);

-- Invalid: vendor cannot skip from placed directly to ready_for_pickup
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000403',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_next_status => 'ready_for_pickup'
-- );

-- Invalid: vendor cannot skip from accepted directly to rider_assigned
-- Use the dedicated assignment flow only after ready_for_pickup.
-- select public.assign_rider_to_order(
--   p_order_id => '00000000-0000-0000-0000-000000000408',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_rider_profile_id => '00000000-0000-0000-0000-000000000601'
-- );

-- Invalid: wrong rider cannot pick up the order
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000404',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000602',
--   p_next_status => 'picked_up'
-- );

-- Invalid: student cannot cancel after vendor has already accepted
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000405',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000701',
--   p_next_status => 'cancelled'
-- );

-- Invalid: rider cannot skip from rider_assigned directly to delivered
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000406',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_next_status => 'delivered'
-- );

-- Invalid: assigned rider cannot skip from picked_up directly to delivered.
-- Delivered now requires the dedicated PIN confirmation flow, and only after in_transit.
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000409',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_next_status => 'delivered'
-- );

-- Valid delivery failure: assigned rider marks delivery as failed from in_transit
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'accepted'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'preparing'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'ready_for_pickup'
);

select public.assign_rider_to_order(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_rider_profile_id => '00000000-0000-0000-0000-000000000601'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'picked_up'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'in_transit'
);

select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_next_status => 'delivery_failed'
);

-- Valid follow-up: vendor cancels after delivery failure, which should release reserved credits
select public.transition_order_status(
  p_order_id => '00000000-0000-0000-0000-000000000407',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_next_status => 'cancelled'
);

-- Invalid: cancelling again should fail, and should not release reserved credits a second time.
-- select public.transition_order_status(
--   p_order_id => '00000000-0000-0000-0000-000000000407',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_next_status => 'cancelled'
-- );

-- Delivery completion is now tested in the delivery PIN sample file.
-- That file covers correct PIN, wrong PIN, expired PIN, and no double-capture.
-- Invalid: after an order is already delivered, trying to deliver again should fail there too.

rollback;
