# ChopBox

ChopBox is a Vite + React frontend with a Supabase backend, Edge Functions, realtime updates, wallets, ordering, rider jobs, payouts, and admin controls.

## Edge Function Auth Rule

Authenticated ChopBox Edge Functions use app-level auth inside the function via:

- `Authorization: Bearer <access_token>` from the browser client
- `requireAuthenticatedUser(request)` inside the function

Because of the Supabase gateway `401 Invalid JWT` issue we debugged in production, authenticated functions should be deployed with:

- `--no-verify-jwt`

This avoids gateway-level JWT rejection and lets the function's own auth helper validate the current user.

### When adding a new authenticated function

If a function calls `requireAuthenticatedUser(request)` or otherwise expects a signed-in user/admin, deploy it with `--no-verify-jwt`.

If a function is truly public, keep normal gateway verification rules as needed for that endpoint.

## Deployment Checklist

Before testing or shipping authenticated Edge Function changes:

1. Make sure the frontend uses `supabase.functions.invoke(...)` without manually overriding the `Authorization` header.
2. Make sure the function uses the shared auth helper at [supabase/functions/_shared/auth.ts](C:/Users/khaeb/OneDrive/Desktop/ChopBox/supabase/functions/_shared/auth.ts).
3. Deploy every authenticated function with `--no-verify-jwt`.
4. Hard-refresh the frontend and sign in again before retesting.

## Functions To Deploy With `--no-verify-jwt`

These current ChopBox functions should be deployed with app-level auth:

- `directory-options`
- `paystack-initialize-topup`
- `paystack-verify-topup`
- `place-order`
- `rider-available-jobs`
- `rider-claim-job`
- `assign-rider`
- `order-transition`
- `confirm-delivery`
- `earnings-mark-available`
- `rider-request-payout`
- `request-manual-topup`
- `vendor-request-payout`
- `admin-approve-manual-topup`
- `admin-reject-manual-topup`
- `admin-flag-order-attention`
- `admin-release-rider-claim`
- `admin-cancel-stuck-order`
- `admin-set-vendor-approval`
- `admin-set-rider-verification`
- `admin-approve-payout`
- `admin-reject-payout`
- `admin-mark-payout-paid`
- `wallet-topup`
- `wallet-transfer`
- `wallet-reserve-order`
- `wallet-release-order`
- `wallet-capture-order`

The `wallet-*` maintenance functions are admin-only service-role wrappers. Student, vendor, and rider flows should continue using the dedicated order, top-up, and payout functions rather than calling these directly.

## Example Redeploy Commands

```powershell
supabase functions deploy directory-options --no-verify-jwt
supabase functions deploy paystack-initialize-topup --no-verify-jwt
supabase functions deploy paystack-verify-topup --no-verify-jwt
```

For a larger auth-related rollout, redeploy the full authenticated function set above.
