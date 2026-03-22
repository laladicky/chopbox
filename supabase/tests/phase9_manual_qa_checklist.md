# ChopBox Phase 9 Manual QA Checklist

This checklist is for local testing of one full student -> vendor -> rider flow.

Before starting, make sure:

- all migrations are already applied
- the Phase 8 frontend files are present
- you are using a local or test Supabase project, not production
- authenticated Edge Functions have been deployed with `--no-verify-jwt` if they use `requireAuthenticatedUser(request)`

## 1. Create the demo auth users

In Supabase Auth, create these three users:

- `student@chopbox.test`
- `vendor@chopbox.test`
- `rider@chopbox.test`

Use any passwords you like, but keep them simple for local testing.

## 2. Run the demo seed

Run this manually in the Supabase SQL editor or another privileged SQL session:

- [phase9_demo_seed.sql](/C:/Users/khaeb/OneDrive/Desktop/ChopBox/supabase/seeds/phase9_demo_seed.sql)

What this should do:

- create one student profile
- create one vendor profile
- create one rider profile
- create wallet accounts
- top up the student wallet to `200.00 MC`

Important:

- the demo seed is safe to rerun
- it will not create the same top-up twice
- if you want to replay the full order flow from a clean business state, run the reset helper first

## 3. Start the frontend

Make sure the frontend has:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Then run:

- `npm install`
- `npm run dev`

If you are testing function changes, redeploy the affected authenticated functions first. The current production-safe rule is documented in:

- [README.md](/C:/Users/khaeb/OneDrive/Desktop/ChopBox/README.md)

Open the local Vite URL in the browser.

## 4. Student flow

Sign in as `student@chopbox.test`.

Check:

- the wallet shows available balance
- the wallet starts with `200.00 MC` available
- the vendor list loads

Then:

- place one order

Check:

- the order appears with status `placed`
- student available balance goes down
- student reserved balance goes up

## 5. Vendor flow

Sign in as `vendor@chopbox.test`.

Check:

- the placed order is visible
- only vendor actions are shown

Then move the order through:

- `accepted`
- `preparing`
- `ready_for_pickup`
- assign the demo rider

Check:

- status updates after each step
- rider assignment succeeds only once

## 6. Rider flow

Sign in as `rider@chopbox.test`.

Check:

- only assigned orders are visible

Then move the order through:

- `picked_up`
- `in_transit`

Check:

- the demo PIN is shown after `in_transit`
- the delivery PIN form appears only in `in_transit`

Then:

- enter the correct PIN
- confirm delivery

Check:

- order becomes `delivered`

## 7. Wallet and earnings checks

Sign back in as the student and check:

- reserved balance returns to `0.00`
- available balance stays reduced after successful delivery

In Supabase table editor or SQL:

- `wallet_ledger` should contain:
  - a `topup`
  - an `order_reserve`
  - an `order_capture`
- `vendor_earnings` should contain one row for the order
- `rider_earnings` should contain one row for the order

## 8. Optional repeat-reset

If you want to repeat the same local demo flow, first sign out in the browser, then run:

- [phase9_demo_reset.sql](/C:/Users/khaeb/OneDrive/Desktop/ChopBox/supabase/seeds/phase9_demo_reset.sql)

This helper:

- removes demo orders and payout-stage rows
- keeps the demo users and profiles
- keeps the student top-up ledger row
- restores the student wallet cache from the remaining ledger

Use it only for local QA.
