import { useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, Flame } from "lucide-react";

const mockOrders = [
  {
    id: "CBX-000025",
    status: "pending",
    elapsed: "03m",
    customer: "Ayensu Zone",
    items: [
      { quantity: 2, name: "Banku & Tilapia" },
      { quantity: 1, name: "Extra Shito" },
    ],
    note: "Low pepper. Pickup runner waiting.",
  },
  {
    id: "CBX-000026",
    status: "pending",
    elapsed: "05m",
    customer: "Science Block",
    items: [
      { quantity: 1, name: "Jollof Rice & Chicken" },
      { quantity: 1, name: "Sobolo" },
    ],
    note: "Batch with north-side orders.",
  },
  {
    id: "CBX-000021",
    status: "preparing",
    elapsed: "14m",
    customer: "Amamoma Gate",
    items: [
      { quantity: 3, name: "Waakye Complete" },
      { quantity: 2, name: "Boiled Egg" },
    ],
    note: "No gari on one pack.",
  },
  {
    id: "CBX-000019",
    status: "preparing",
    elapsed: "18m",
    customer: "Old Site",
    items: [
      { quantity: 4, name: "Fried Rice" },
      { quantity: 4, name: "Chicken Wings" },
    ],
    note: "Rider batch target: 12:45.",
  },
  {
    id: "CBX-000017",
    status: "ready",
    elapsed: "27m",
    customer: "Ayensu Zone",
    items: [
      { quantity: 2, name: "Plain Rice & Stew" },
      { quantity: 1, name: "Plantain Side" },
    ],
    note: "Sealed and labeled.",
  },
];

const columns = [
  {
    key: "pending",
    title: "Pending",
    eyebrow: "New",
    icon: Clock3,
    action: "Accept Order",
    accent: "border-orange-400 text-orange-300",
    button: "bg-orange-500 text-white hover:bg-orange-400",
  },
  {
    key: "preparing",
    title: "Preparing",
    eyebrow: "In Kitchen",
    icon: Flame,
    action: "Mark Ready",
    accent: "border-sky-400 text-sky-300",
    button: "bg-sky-500 text-white hover:bg-sky-400",
  },
  {
    key: "ready",
    title: "Ready",
    eyebrow: "For Pickup",
    icon: CheckCircle2,
    action: "Hand Off",
    accent: "border-lime-400 text-lime-300",
    button: "bg-lime-400 text-zinc-950 hover:bg-lime-300",
  },
];

function OrderTicket({ order, action, buttonClass }) {
  return (
    <article className="relative overflow-hidden rounded-sm border border-zinc-300 bg-yellow-50 text-zinc-950 shadow-xl shadow-black/30 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="absolute inset-x-0 top-0 h-1 bg-[repeating-linear-gradient(90deg,#18181b_0,#18181b_8px,transparent_8px,transparent_16px)] opacity-20" />
      <div className="border-b border-dashed border-zinc-400 px-4 pb-3 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-2xl font-black tracking-tight">#{order.id}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">
              {order.customer}
            </p>
          </div>
          <div className="rounded-full bg-zinc-950 px-3 py-1 font-mono text-xs font-black text-yellow-50">
            {order.elapsed}
          </div>
        </div>
      </div>

      <div className="space-y-3 px-4 py-4 font-mono">
        {order.items.map((item) => (
          <div key={`${order.id}-${item.name}`} className="flex items-baseline gap-3">
            <span className="min-w-8 text-xl font-black">{item.quantity}x</span>
            <span className="text-base font-bold leading-tight">{item.name}</span>
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-zinc-400 px-4 py-3">
        <p className="min-h-10 text-xs font-semibold leading-5 text-zinc-600">
          {order.note}
        </p>
        <button
          type="button"
          onClick={order.onAdvance}
          className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-black uppercase tracking-[0.16em] transition-colors ${buttonClass}`}
        >
          {action}
          <ArrowRight className="size-4" />
        </button>
      </div>
    </article>
  );
}

export default function KitchenDisplay() {
  const [orders, setOrders] = useState(mockOrders);

  const handleAdvanceOrder = (orderId) => {
    setOrders((currentOrders) => currentOrders.flatMap((order) => {
      if (order.id !== orderId) return [order];
      if (order.status === "pending") return [{ ...order, status: "preparing" }];
      if (order.status === "preparing") return [{ ...order, status: "ready" }];
      return [];
    }));
  };

  return (
    <section className="mx-auto max-w-[1800px]">
      <div className="mb-5 flex flex-col gap-3 border-b border-zinc-800 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.32em] text-zinc-500">
            Live Kitchen Queue
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-white md:text-5xl">
            Kitchen Display System
          </h2>
        </div>
        <p className="max-w-xl text-sm leading-6 text-zinc-400">
          Mock order tickets are in place for the board shell. The store status control above is wired to the live vendor state.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {columns.map((column) => {
          const columnOrders = orders.filter((order) => order.status === column.key);
          const ColumnIcon = column.icon;

          return (
            <section
              key={column.key}
              className="min-h-[32rem] rounded-3xl border border-zinc-800 bg-zinc-900/70 p-3 shadow-2xl shadow-black/20 md:p-4"
            >
              <div className={`mb-4 flex items-center justify-between rounded-2xl border bg-zinc-950 px-4 py-3 ${column.accent}`}>
                <div>
                  <p className="text-[0.65rem] font-black uppercase tracking-[0.28em] opacity-70">
                    {column.eyebrow}
                  </p>
                  <h3 className="mt-1 text-2xl font-black tracking-tight text-white">
                    {column.title}
                  </h3>
                </div>
                <div className="flex size-11 items-center justify-center rounded-full bg-white/10">
                  <ColumnIcon className="size-5" />
                </div>
              </div>

              <div className="space-y-4">
                {columnOrders.map((order) => (
                  <OrderTicket
                    key={order.id}
                    order={{
                      ...order,
                      onAdvance: () => handleAdvanceOrder(order.id),
                    }}
                    action={column.action}
                    buttonClass={column.button}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
