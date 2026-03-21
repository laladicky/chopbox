-- Sample wallet-flow tests for manual or CI adaptation.
-- Replace the UUID placeholders with fixture IDs from your test database.

begin;

-- Top-up success
select public.topup_wallet_credits(
  p_payment_transaction_id => '00000000-0000-0000-0000-000000000101',
  p_description => 'Top-up test'
);

-- Top-up failure: duplicate credit issuance should fail
-- select public.topup_wallet_credits(
--   p_payment_transaction_id => '00000000-0000-0000-0000-000000000101'
-- );

-- Internal transfer success
select public.transfer_wallet_credits(
  p_from_wallet_account_id => '00000000-0000-0000-0000-000000000201',
  p_to_wallet_account_id => '00000000-0000-0000-0000-000000000202',
  p_amount_mc => 50.00,
  p_transfer_type => 'gift',
  p_note => 'Birthday credits'
);

-- Internal transfer failure: insufficient balance should fail
-- select public.transfer_wallet_credits(
--   p_from_wallet_account_id => '00000000-0000-0000-0000-000000000201',
--   p_to_wallet_account_id => '00000000-0000-0000-0000-000000000202',
--   p_amount_mc => 999999.00,
--   p_transfer_type => 'gift'
-- );

-- Reserve credits for an order
select public.reserve_order_credits(
  p_wallet_account_id => '00000000-0000-0000-0000-000000000201',
  p_order_id => '00000000-0000-0000-0000-000000000301',
  p_amount_mc => 75.00
);

-- Release reserved credits
select public.release_order_credits(
  p_wallet_account_id => '00000000-0000-0000-0000-000000000201',
  p_order_id => '00000000-0000-0000-0000-000000000301',
  p_amount_mc => 75.00
);

-- Reserve again for a separate order, then capture on delivery
select public.reserve_order_credits(
  p_wallet_account_id => '00000000-0000-0000-0000-000000000201',
  p_order_id => '00000000-0000-0000-0000-000000000302',
  p_amount_mc => 42.50
);

select public.capture_order_credits(
  p_wallet_account_id => '00000000-0000-0000-0000-000000000201',
  p_order_id => '00000000-0000-0000-0000-000000000302',
  p_amount_mc => 42.50
);

-- Failure: releasing an already captured order should fail
-- select public.release_order_credits(
--   p_wallet_account_id => '00000000-0000-0000-0000-000000000201',
--   p_order_id => '00000000-0000-0000-0000-000000000302',
--   p_amount_mc => 42.50
-- );

rollback;
