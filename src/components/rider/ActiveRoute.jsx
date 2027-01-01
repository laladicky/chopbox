import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Clock3,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
} from "lucide-react";
import SoundToggle from "@/components/SoundToggle";
import RiderThemeToggle from "@/components/rider/RiderThemeToggle";
import SlideToConfirm from "@/components/rider/SlideToConfirm";
import { confirmDelivery, confirmOrderPickup, transitionOrder } from "@/services/api";

const INPUT_CLASS = "mb-3 h-14 w-full rounded-2xl border border-zinc-300 bg-white px-4 text-lg font-black tracking-wide text-zinc-950 outline-none transition focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:focus:border-white";

function displayCode(order) {
  return order?.order_code || `CBX-${String(order?.id ?? "").slice(0, 8).toUpperCase()}`;
}

function orderItems(order) {
  return Array.isArray(order?.order_items) ? order.order_items : [];
}

function vendorName(order) {
  return order?.vendor_profile?.business_name
    || order?.vendor_profile?.full_name
    || "Campus kitchen";
}

function studentName(order) {
  return order?.student_profile?.full_name
    || order?.student_username
    || "Student";
}

function dropoffLabel(order) {
  return order?.dropoff_display_address
    || order?.dropoff_location_name
    || order?.delivery_location
    || "Campus drop-off";
}

function statusCopy(status) {
  if (status === "rider_assigned") {
    return {
      label: "Pickup verification",
      body: "Collect the order from the vendor and enter the vendor order code.",
      accent: "text-orange-500",
      icon: PackageCheck,
    };
  }

  return {
    label: "Drop-off verification",
    body: "Meet the student at the drop-off point and enter their delivery PIN.",
    accent: "text-emerald-500",
    icon: Navigation,
  };
}

export default function ActiveRoute({ order, onRefresh, onCompleted }) {
  const [orderCode, setOrderCode] = useState("");
  const [studentPin, setStudentPin] = useState("");
  const [isConfirmingPickup, setIsConfirmingPickup] = useState(false);
  const [isConfirmingDelivery, setIsConfirmingDelivery] = useState(false);
  const copy = useMemo(() => statusCopy(order?.status), [order?.status]);
  const StatusIcon = copy.icon;
  const isPickupStep = order?.status === "rider_assigned";
  const phone = order?.student_profile?.phone;

  const handleConfirmPickup = async () => {
    const normalizedCode = orderCode.trim().toUpperCase();

    if (!normalizedCode) {
      toast.error("Enter the vendor order code.");
      return;
    }

    setIsConfirmingPickup(true);

    try {
      await confirmOrderPickup({
        order_id: order.id,
        order_code: normalizedCode,
        metadata: {
          source: "rider_active_route",
        },
      });

      await transitionOrder({
        order_id: order.id,
        next_status: "in_transit",
        metadata: {
          source: "rider_active_route_after_pickup",
        },
      });

      toast.success("Pickup confirmed. Continue to drop-off.");
      setOrderCode("");
      await onRefresh?.({ quiet: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Pickup confirmation failed.");
    } finally {
      setIsConfirmingPickup(false);
    }
  };

  const handleConfirmDelivery = async () => {
    const normalizedPin = studentPin.trim();

    if (!normalizedPin) {
      toast.error("Enter the student delivery PIN.");
      return;
    }

    setIsConfirmingDelivery(true);

    try {
      if (order.status === "picked_up") {
        await transitionOrder({
          order_id: order.id,
          next_status: "in_transit",
          metadata: {
            source: "rider_active_route_before_delivery",
          },
        });
      }

      await confirmDelivery({
        order_id: order.id,
        delivery_pin: normalizedPin,
        metadata: {
          source: "rider_active_route",
        },
      });

      setStudentPin("");
      // Clears any earlier "wrong PIN" message.
      toast.dismiss();
      await onCompleted?.(order);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delivery confirmation failed.");
    } finally {
      setIsConfirmingDelivery(false);
    }
  };

  if (!order) return null;

  return (
    <section className="min-h-screen bg-zinc-50 px-4 pb-60 pt-5 text-zinc-950 dark:bg-zinc-950 dark:text-white sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        <header className="flex flex-col gap-4 rounded-[2rem] border border-zinc-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.04] shadow-xl shadow-zinc-950/5 backdrop-blur dark:shadow-2xl dark:shadow-black/30 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-black uppercase tracking-[0.28em] text-orange-600 dark:text-orange-300">
                Active Route
              </p>
              <div className="flex items-center gap-2">
                <SoundToggle />
                <RiderThemeToggle />
              </div>
            </div>
            <h1 className="mt-2 text-4xl font-black tracking-tight md:text-6xl">
              #{displayCode(order)}
            </h1>
            <p className="mt-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
              {vendorName(order)} to {dropoffLabel(order)}
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 dark:border-white/10 dark:bg-zinc-900 py-3">
            <StatusIcon className={`size-5 ${copy.accent}`} />
            <div>
              <p className="text-sm font-black">{copy.label}</p>
              <p className="text-xs text-zinc-500">{order.status}</p>
            </div>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1fr_0.85fr]">
          <div className="rounded-[2rem] border border-zinc-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white">
                <MapPin className="size-6" />
              </div>
              <div>
                <h2 className="text-xl font-black tracking-tight">Route Details</h2>
                <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{copy.body}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-4 dark:border-white/10 dark:bg-zinc-900">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Pickup</p>
                <p className="mt-2 text-lg font-black">{vendorName(order)}</p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{order?.vendor_profile?.campus || "Campus vendor"}</p>
              </div>
              <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-4 dark:border-white/10 dark:bg-zinc-900">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Drop-off</p>
                <p className="mt-2 text-lg font-black">{dropoffLabel(order)}</p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{order.dropoff_room_note || "No room note"}</p>
              </div>
            </div>

            <div className="mt-5 rounded-3xl border border-zinc-200 bg-zinc-50 p-4 dark:border-white/10 dark:bg-zinc-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Student</p>
                  <p className="mt-2 text-lg font-black">{studentName(order)}</p>
                </div>
                {phone ? (
                  <a
                    href={`tel:${phone}`}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    <Phone className="size-4" />
                    Call
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-zinc-200 bg-yellow-50 p-5 text-zinc-950 shadow-xl shadow-zinc-950/5 dark:border-white/10 dark:shadow-2xl dark:shadow-black/30">
            <div className="border-b border-dashed border-zinc-400 pb-4">
              <p className="font-mono text-2xl font-black">ORDER TICKET</p>
              <p className="mt-1 text-xs font-black uppercase tracking-[0.18em] text-zinc-500">
                {orderItems(order).length} item group
              </p>
            </div>
            <div className="space-y-3 py-4 font-mono">
              {orderItems(order).map((item) => (
                <div key={item.id} className="flex items-start gap-3">
                  <span className="min-w-8 text-xl font-black">{Number(item.quantity ?? 1)}x</span>
                  <div>
                    <p className="font-black">{item.item_name}</p>
                    {item.selected_addons?.length ? (
                      <p className="mt-1 text-xs font-bold text-zinc-500">
                        + {item.selected_addons.map((addon) => addon.name).join(", + ")}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-dashed border-zinc-400 pt-4">
              <div className="flex items-center justify-between font-mono font-black">
                <span>Total</span>
                <span>{Number(order.total_amount_mc ?? 0).toFixed(2)} MC</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-zinc-200 bg-white dark:border-white/10 dark:bg-white/[0.03] px-4 py-3 text-xs font-semibold text-zinc-500">
          <Clock3 className="size-4" />
          Keep this screen open. Live order status changes sync automatically.
        </div>
      </div>

      <form
        onSubmit={(event) => {
          // Enter on the keyboard only closes it. Confirming takes the slider.
          event.preventDefault();
          document.activeElement?.blur();
        }}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur dark:border-white/10 dark:bg-zinc-900/95"
      >
        <div className="mx-auto max-w-xl">
          {isPickupStep ? (
            <>
              <label className="block">
                <span className="mb-2 block text-sm font-black">Vendor order code</span>
                <input
                  value={orderCode}
                  onChange={(event) => setOrderCode(event.target.value)}
                  placeholder="CBX-000025"
                  autoComplete="off"
                  className={`${INPUT_CLASS} uppercase`}
                />
              </label>
              <SlideToConfirm
                key="pickup"
                label="Slide to confirm pickup"
                disabledLabel="Enter the order code"
                busyLabel="Confirming pickup"
                disabled={!orderCode.trim()}
                isBusy={isConfirmingPickup}
                onConfirm={handleConfirmPickup}
              />
            </>
          ) : (
            <>
              <label className="block">
                <span className="mb-2 block text-sm font-black">Student's delivery PIN</span>
                <input
                  value={studentPin}
                  onChange={(event) => setStudentPin(event.target.value)}
                  placeholder="Enter delivery PIN"
                  autoComplete="off"
                  className={INPUT_CLASS}
                />
              </label>
              <SlideToConfirm
                key="delivery"
                label="Slide to confirm delivery"
                disabledLabel="Enter the student's PIN"
                busyLabel="Confirming delivery"
                disabled={!studentPin.trim()}
                isBusy={isConfirmingDelivery}
                onConfirm={handleConfirmDelivery}
              />
            </>
          )}
        </div>
      </form>
    </section>
  );
}
