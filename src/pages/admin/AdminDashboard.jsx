import { Link } from "react-router-dom";
import { BadgeCheck, Store, UsersRound } from "lucide-react";
import usePageTitle from "@/hooks/usePageTitle";

const cards = [
  {
    title: "Vendor Approvals",
    copy: "Review campus kitchens waiting for marketplace activation.",
    to: "/admin/vendors",
    icon: Store,
    accent: "bg-orange-500",
  },
  {
    title: "Rider Verification",
    copy: "Approve fleet operators before they touch live delivery jobs.",
    to: "/admin/riders",
    icon: BadgeCheck,
    accent: "bg-emerald-500",
  },
  {
    title: "Staff Management",
    copy: "Super admin controls for elevating trusted operators.",
    to: "/admin/staff",
    icon: UsersRound,
    accent: "bg-zinc-950",
  },
];

export default function AdminDashboard() {
  usePageTitle("ChopBox Admin | Mission Control");

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8">
      <section className="relative overflow-hidden rounded-[2.25rem] bg-zinc-950 p-7 text-white shadow-2xl shadow-zinc-950/10 sm:p-10">
        <div className="absolute right-[-5rem] top-[-7rem] h-64 w-64 rounded-full bg-orange-400/25 blur-3xl" />
        <div className="absolute bottom-[-7rem] left-[20%] h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-orange-200">
            Operational command
          </p>
          <h2 className="mt-4 text-4xl font-black tracking-tight sm:text-6xl">
            Keep the marketplace clean, trusted, and moving.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400">
            This portal is intentionally narrow: approve identity, protect access,
            and leave wallet settlement logic to the locked backend.
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {cards.map((card, index) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              to={card.to}
              className={[
                "group rounded-[1.75rem] border border-zinc-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-zinc-900/10",
                index === 1 ? "md:translate-y-5" : "",
              ].join(" ")}
            >
              <div className={`grid size-12 place-items-center rounded-2xl ${card.accent} text-white`}>
                <Icon className="size-5" />
              </div>
              <h3 className="mt-6 text-xl font-black tracking-tight">{card.title}</h3>
              <p className="mt-3 text-sm leading-6 text-zinc-500">{card.copy}</p>
              <p className="mt-6 text-sm font-black text-orange-600 transition group-hover:translate-x-1">
                Open workflow
              </p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
