export const CURRENT_TERMS_VERSION = "2026-03-23";

export const TERMS_SECTIONS = [
  {
    id: "about",
    title: "About ChopBox",
    body: [
      "ChopBox is a campus meal ordering and delivery platform that connects students, approved vendors, riders, and platform administrators.",
      "We coordinate ordering, payments, delivery handoff, and operational issue handling inside the ChopBox ecosystem.",
    ],
  },
  {
    id: "wallet",
    title: "Wallet and payments",
    body: [
      "The ChopBox wallet is a closed-loop platform-use wallet intended for meal purchases and related fees inside the ChopBox ecosystem.",
      "Wallet balances are not a bank account, are not savings products, and are not a standard cash withdrawal product.",
      "Approved refunds or credits, where applicable, will usually be returned as ChopBox wallet credits.",
      "ChopBox may consider exceptional handling in limited cases at its discretion and subject to applicable law and platform policy.",
    ],
  },
  {
    id: "orders",
    title: "Orders and fulfillment",
    body: [
      "Orders are accepted subject to vendor availability, platform rules, rider availability, and operational capacity controls.",
      "Order identity, pickup verification, and delivery confirmation may require package codes, delivery PINs, or other platform checks before an order is completed.",
    ],
  },
  {
    id: "dropoff",
    title: "Drop-off and delivery responsibilities",
    body: [
      "Students must choose a valid ChopBox drop-off point and provide clear optional room or landmark notes when needed.",
      "Students are responsible for being reachable and ready to complete handoff requirements, including providing the delivery PIN when requested.",
    ],
  },
  {
    id: "issues",
    title: "Issues and disputes",
    body: [
      "Students can report order issues through the platform. ChopBox may review the order record, fulfillment events, and related operational notes before deciding how to handle the issue.",
      "Issue reporting in this version creates an auditable review trail. It does not automatically create refunds, payout reversals, or penalties.",
    ],
  },
  {
    id: "responsibilities",
    title: "User responsibilities",
    body: [
      "Users must provide accurate account information, protect their login credentials, and use the platform in good faith.",
      "Abuse, fraudulent claims, misuse of wallet credits, manipulation of delivery flows, or attempts to bypass platform controls may lead to suspension or account restrictions.",
    ],
  },
  {
    id: "misuse",
    title: "Misuse, abuse, and suspension",
    body: [
      "ChopBox may pause, restrict, or suspend accounts when we reasonably believe platform rules, operational safety, or payment integrity are at risk.",
      "We may also pause certain actions temporarily during investigations, outages, or operational exceptions.",
    ],
  },
  {
    id: "liability",
    title: "Liability and limitations",
    body: [
      "ChopBox works to operate the platform reliably, but service interruptions, delays, vendor stock issues, rider availability limits, and other operational failures can still happen.",
      "Nothing in these terms removes rights that cannot legally be excluded. Subject to applicable law, ChopBox's responsibility is limited to the platform services we actually provide.",
    ],
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: [
      "ChopBox may update these terms as the platform evolves. When terms materially change, continued access may require a fresh acceptance of the latest version.",
    ],
  },
];

export function hasAcceptedCurrentTerms(profile) {
  return Boolean(profile?.terms_accepted_at) && profile?.terms_version === CURRENT_TERMS_VERSION;
}
