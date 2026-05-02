import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import usePageTitle from "@/hooks/usePageTitle";

export default function TermsOfUse() {
  usePageTitle("ChopBox | Terms of Use");

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-6 text-zinc-950 dark:bg-zinc-950 dark:text-white md:px-8 md:py-10">
      <main className="mx-auto max-w-3xl">
        <Link
          to="/account/settings"
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-black text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="size-4" />
          Back to Settings
        </Link>

        <article className="rounded-[2rem] border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 md:p-10">
          <header className="border-b border-zinc-200 pb-6 dark:border-zinc-800">
            <p className="text-sm font-black uppercase tracking-[0.18em] text-orange-500">
              CHOPBOX TERMS OF USE
            </p>
            <p className="mt-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
              Last Updated: May 2026
            </p>
          </header>

          <div className="mt-8 space-y-8 text-base leading-8 text-zinc-700 dark:text-zinc-300">
            <section>
              <h1 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
                1. Acceptance of Terms
              </h1>
              <p className="mt-3">
                By accessing, registering for, or using the ChopBox platform, you agree to be bound by these Terms of Use.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
                2. Meal Credits (MC) & Closed-Loop Prepayment System
              </h2>
              <p className="mt-3">
                ChopBox operates exclusively using a closed-loop digital token known as 'Meal Credits' (MC). MC is a measurement of prepaid value intended solely for purchasing food and services from registered vendors strictly within the ChopBox platform.
              </p>

              <p className="mt-4">
                <span className="font-black text-zinc-950 dark:text-white">Not a Bank Account:</span> ChopBox is a technology marketplace, not a bank, fintech, or Dedicated Electronic Money Issuer (DEMI). MC is not electronic money, a financial deposit, or fiat currency.
              </p>

              <p className="mt-4">
                <span className="font-black text-zinc-950 dark:text-white">Non-Withdrawable:</span> To ensure funds are used strictly for their intended purpose (campus meals), MC balances are strictly non-withdrawable. MC cannot be redeemed for cash, transferred to Mobile Money (MoMo) wallets, or moved to traditional bank accounts.
              </p>

              <p className="mt-4">
                <span className="font-black text-zinc-950 dark:text-white">Special Refunds:</span> In exceptional, severe circumstances (e.g., permanent account closure), a manual refund to the original funding source may be requested by filing a formal Support Report. These are evaluated on a case-by-case basis at the sole discretion of ChopBox management and are not guaranteed.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
                3. Top-Ups, Disputes & Chargebacks
              </h2>

              <p className="mt-3">
                <span className="font-black text-zinc-950 dark:text-white">Funding:</span> Wallet top-ups are processed securely via licensed third-party payment gateways (e.g., Paystack).
              </p>

              <p className="mt-4">
                <span className="font-black text-zinc-950 dark:text-white">Chargebacks:</span> Any fraudulent chargebacks or payment disputes filed directly with your bank or MoMo provider after a successful top-up will result in immediate account suspension and forfeiture of remaining MC.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-black tracking-tight text-zinc-950 dark:text-white">
                4. Ordering, Fulfillment & Vendor Liability
              </h2>

              <p className="mt-3">
                <span className="font-black text-zinc-950 dark:text-white">Liability:</span> Vendors are entirely responsible for the quality, safety, and preparation of the food. ChopBox is not liable for foodborne illnesses, allergies, or preparation errors.
              </p>

              <p className="mt-4">
                <span className="font-black text-zinc-950 dark:text-white">Handoffs:</span> It is your responsibility to be present at the designated campus drop-off zone at the estimated time. Uncollected orders will not be refunded.
              </p>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
