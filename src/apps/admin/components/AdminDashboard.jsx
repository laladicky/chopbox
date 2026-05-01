import { HugeiconsIcon } from "@hugeicons/react";
import {
  BankIcon,
  MapsLocation01Icon,
  Store04Icon,
} from "@hugeicons/core-free-icons";
import VendorTable from "@/apps/admin/components/VendorTable";
import usePageTitle from "@/hooks/usePageTitle";

const navigationItems = [
  {
    label: "Vendor Queue",
    icon: Store04Icon,
    isActive: true,
  },
  {
    label: "Logistics & Maps",
    icon: MapsLocation01Icon,
    isActive: false,
  },
  {
    label: "Treasury",
    icon: BankIcon,
    isActive: false,
  },
];

export default function AdminDashboard() {
  usePageTitle("ChopBox Admin | Mission Control");

  return (
    <div className="min-h-screen bg-gray-50 text-slate-950">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 bg-slate-900 text-slate-100 md:flex md:flex-col">
          <div className="border-b border-white/10 px-6 py-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              Operations
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">
              ChopBox Admin
            </h1>
          </div>

          <nav className="flex flex-1 flex-col gap-2 px-4 py-6">
            {navigationItems.map((item) => (
              <a
                key={item.label}
                href="#"
                aria-current={item.isActive ? "page" : undefined}
                className={
                  item.isActive
                    ? "flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 shadow-sm"
                    : "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                }
              >
                <HugeiconsIcon icon={item.icon} strokeWidth={2} />
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          <div className="border-t border-white/10 px-6 py-5">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
              Secure admin area
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Vendor approvals are protected by Supabase RLS and admin RPC
              workflows.
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
            <div className="flex h-16 items-center justify-between px-4 md:px-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-400 md:hidden">
                  ChopBox Admin
                </p>
                <h2 className="text-xl font-semibold tracking-tight text-gray-950">
                  Pending Approvals
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-medium text-gray-950">Admin</p>
                  <p className="text-xs text-gray-500">Vendor operations</p>
                </div>
                <div className="flex size-10 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                  A
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto bg-gray-50">
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
              <section className="flex flex-col gap-2">
                <p className="text-sm font-medium text-gray-500">
                  Vendor Management
                </p>
                <h3 className="text-3xl font-semibold tracking-tight text-gray-950">
                  Review and approve new kitchen applications
                </h3>
                <p className="max-w-3xl text-sm leading-6 text-gray-600">
                  Check applicant details, review kitchen descriptions, and
                  route approval decisions through the secured admin workflow.
                </p>
              </section>

              <VendorTable />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
