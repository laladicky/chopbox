-- Sample payout foundation tests.
-- Replace UUID placeholders with fixture IDs from your test database.

begin;

-- Rider requests payout from available earnings.
-- The available earnings total must be at least 50.00 for riders.
select public.rider_request_payout(
  p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
  p_requested_note => 'First rider withdrawal request'
);

-- Vendor requests payout from available earnings.
select public.vendor_request_payout(
  p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
  p_requested_note => 'Vendor payout request'
);

-- Inspect payout requests and linked items.
select *
from public.payout_requests
where beneficiary_profile_id in (
  '00000000-0000-0000-0000-000000000601',
  '00000000-0000-0000-0000-000000000501'
);

select *
from public.payout_request_items;

-- Invalid: rider below the minimum amount cannot request payout.
-- select public.rider_request_payout(
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000602',
--   p_requested_note => 'Too small'
-- );

-- Invalid: rider cannot request payout from pending earnings.
-- This rider should have earnings that are still pending, not available.
-- select public.rider_request_payout(
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000603',
--   p_requested_note => 'Pending earnings only'
-- );

-- Invalid: the same available earnings cannot be included again in another payout request.
-- select public.rider_request_payout(
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_requested_note => 'Duplicate request'
-- );

-- Invalid: vendor cannot include already-locked earnings again in another payout request.
-- select public.vendor_request_payout(
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_requested_note => 'Duplicate vendor request'
-- );

-- Admin approves a payout request.
select public.admin_approve_payout(
  p_payout_request_id => '00000000-0000-0000-0000-000000001101',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000901',
  p_admin_note => 'Approved for payout'
);

-- Invalid: non-admin cannot approve payouts.
-- select public.admin_approve_payout(
--   p_payout_request_id => '00000000-0000-0000-0000-000000001101',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501'
-- );

-- Admin marks an approved payout as paid.
select public.admin_mark_payout_paid(
  p_payout_request_id => '00000000-0000-0000-0000-000000001101',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000901',
  p_payout_reference => 'manual-transfer-001',
  p_admin_note => 'Marked paid manually'
);

-- Invalid: marking paid again should fail.
-- select public.admin_mark_payout_paid(
--   p_payout_request_id => '00000000-0000-0000-0000-000000001101',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000901'
-- );

-- Admin rejects a different requested payout.
select public.admin_reject_payout(
  p_payout_request_id => '00000000-0000-0000-0000-000000001102',
  p_actor_profile_id => '00000000-0000-0000-0000-000000000901',
  p_admin_note => 'Rejected for review'
);

-- After rejection, the linked earnings become eligible again.
-- A new payout request for the same beneficiary should now succeed safely.
select public.vendor_request_payout(
  p_actor_profile_id => '00000000-0000-0000-0000-000000000502',
  p_requested_note => 'Request again after rejection'
);

-- Approved or paid payout requests do not release linked earnings.
-- These duplicate attempts should still fail because the earnings remain locked.
-- select public.vendor_request_payout(
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501',
--   p_requested_note => 'Should still be locked after paid'
-- );

-- select public.rider_request_payout(
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601',
--   p_requested_note => 'Should still be locked after paid'
-- );

-- Invalid: non-admin cannot reject payouts.
-- select public.admin_reject_payout(
--   p_payout_request_id => '00000000-0000-0000-0000-000000001102',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000501'
-- );

-- Invalid: non-admin cannot mark payouts paid.
-- select public.admin_mark_payout_paid(
--   p_payout_request_id => '00000000-0000-0000-0000-000000001101',
--   p_actor_profile_id => '00000000-0000-0000-0000-000000000601'
-- );

rollback;
