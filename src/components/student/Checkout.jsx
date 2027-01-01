import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, MapPin, Minus, Plus, ReceiptText, Wallet } from "lucide-react";
import { useCheckoutData } from "@/hooks/useCheckoutData";
import useStudentDashboardData from "@/hooks/useStudentDashboardData";
import SuspendedNotice from "@/components/SuspendedNotice";
import useMySuspension from "@/hooks/useMySuspension";
import ItemBuilderModal from "@/components/student/ItemBuilderModal";
import {
  formatDropoffSelectionPreview,
  formatDropoffZone,
} from "@/lib/dropoff";

function formatMc(value) {
  const amount = Number(value || 0);
  return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
}

function selectedAddonSignature(addons = []) {
  return addons
    .map((addon) => String(addon.id ?? addon.name ?? ""))
    .filter(Boolean)
    .sort()
    .join("|");
}

function cartLineKey(itemId, selectedAddons = []) {
  return `${itemId}:${selectedAddonSignature(selectedAddons)}`;
}

function hasAddons(item) {
  return Array.isArray(item?.addons) && item.addons.length > 0;
}

export default function Checkout({ vendorProfileId, vendorName = "Campus Kitchen" }) {
  const {
    menuItems,
    dropoffLocations,
    deliveryFeeMc,
    isVendorSuspended,
    isLoading,
    isSubmitting,
    error,
    orderResult,
    submitOrder,
  } = useCheckoutData(vendorProfileId);
  const {
    wallet,
    isLoading: isWalletLoading,
    error: walletError,
  } = useStudentDashboardData();

  const isSuspended = useMySuspension();

  const [cartLines, setCartLines] = useState([]);
  const [builderItem, setBuilderItem] = useState(null);
  const [dropoffLocationId, setDropoffLocationId] = useState("");
  const [dropoffRoomNote, setDropoffRoomNote] = useState("");
  const [note, setNote] = useState("");

  const selectedLocation = useMemo(
    () => dropoffLocations.find((location) => location.id === dropoffLocationId) ?? null,
    [dropoffLocationId, dropoffLocations]
  );

  const ticketItems = useMemo(() => (
    cartLines
      .map((line) => ({
        ...line,
        lineTotal: Number(line.unitPrice || 0) * Number(line.quantity || 0),
      }))
      .filter((line) => line.quantity > 0)
  ), [cartLines]);

  const selectedItems = useMemo(
    () =>
      ticketItems.map((item) => ({
        menu_item_id: item.menu_item_id,
        quantity: item.quantity,
        selected_addons: item.selected_addons ?? [],
      })),
    [ticketItems]
  );

  const subtotal = useMemo(
    () => ticketItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [ticketItems]
  );

  const isDeliveryFeeKnown = deliveryFeeMc !== null;
  const finalTotal = selectedItems.length > 0 ? subtotal + Number(deliveryFeeMc ?? 0) : 0;
  const availableBalance = Number(wallet?.available_balance_mc ?? 0);
  const deficit = Math.max(finalTotal - availableBalance, 0);
  const canPay = selectedItems.length > 0
    && isDeliveryFeeKnown
    && Boolean(dropoffLocationId)
    && availableBalance >= finalTotal
    && !isSuspended
    && !isVendorSuspended
    && !isSubmitting;

  const upsertCartLine = ({ item, selectedAddons = [], unitPrice = Number(item.price_mc || 0) }) => {
    const key = cartLineKey(item.id, selectedAddons);

    setCartLines((current) => {
      const existingLine = current.find((line) => line.key === key);

      if (existingLine) {
        return current.map((line) => (
          line.key === key ? { ...line, quantity: line.quantity + 1 } : line
        ));
      }

      return [
        ...current,
        {
          key,
          menu_item_id: item.id,
          name: item.name,
          image_url: item.image_url ?? null,
          selected_addons: selectedAddons,
          quantity: 1,
          unitPrice,
        },
      ];
    });
  };

  const updateCartLineQuantity = (lineKey, nextQuantity) => {
    setCartLines((current) => {
      const normalizedQuantity = Math.max(0, nextQuantity);

      if (normalizedQuantity === 0) {
        return current.filter((line) => line.key !== lineKey);
      }

      return current.map((line) => (
        line.key === lineKey ? { ...line, quantity: normalizedQuantity } : line
      ));
    });
  };

  const handleMenuItemTap = (item) => {
    if (hasAddons(item)) {
      setBuilderItem(item);
      return;
    }

    upsertCartLine({ item });
  };

  const handleBuilderAddToCart = ({ item, selectedAddons, unitPrice }) => {
    upsertCartLine({ item, selectedAddons, unitPrice });
    setBuilderItem(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canPay) return;

    await submitOrder({
      items: selectedItems,
      dropoffLocationId,
      dropoffRoomNote,
      note,
    });
  };

  if (!vendorProfileId) {
    return <div className="p-6 text-sm text-red-600">Missing vendor.</div>;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f4ed] px-4">
        <div className="rounded-3xl bg-white px-5 py-4 text-sm font-semibold text-zinc-500 shadow-sm">
          Loading your order ticket...
        </div>
      </div>
    );
  }

  if (orderResult) {
    return (
      <div className="min-h-screen bg-[#f7f4ed] px-4 py-6">
        <div className="mx-auto flex min-h-[70vh] max-w-md items-center">
          <div className="w-full rounded-[2rem] bg-white p-7 text-center shadow-xl shadow-zinc-950/5">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="size-7" />
            </div>
            <h1 className="mt-5 text-2xl font-black tracking-tight text-zinc-950">
              Order placed
            </h1>
            <p className="mt-2 text-sm leading-6 text-zinc-500">
              Your Meal Credits have been reserved and the kitchen has received your order.
            </p>
            <a
              href="/account"
              className="mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-zinc-950 px-6 text-sm font-bold text-white"
            >
              Back to feed
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="min-h-screen bg-[#f7f4ed] px-4 pb-40 pt-5 text-zinc-950">
      <div className="mx-auto max-w-lg space-y-5">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="flex size-11 items-center justify-center rounded-2xl bg-white text-zinc-950 shadow-sm"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-orange-500">
              Order Ticket
            </p>
            <h1 className="text-2xl font-black tracking-tight text-zinc-950">{vendorName}</h1>
          </div>
        </header>

        {isSuspended ? (
          <SuspendedNotice>You can't place new orders. Your Meal Credits are safe.</SuspendedNotice>
        ) : null}

        {isVendorSuspended ? (
          <div role="status" className="rounded-3xl border border-zinc-300 bg-white p-4 text-sm font-semibold text-zinc-700">
            This vendor is not taking orders right now. Please choose another vendor.
          </div>
        ) : null}

        {(error || walletError) ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error || walletError}
          </div>
        ) : null}

        <section className="overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-zinc-950/5">
          <div className="border-b border-dashed border-zinc-200 bg-zinc-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-2xl bg-zinc-950 text-white">
                <ReceiptText className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-black tracking-tight">Your meal ticket</h2>
                <p className="text-xs font-semibold text-zinc-500">Pick your plate, then lock it in with MC.</p>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div className="space-y-3">
              {menuItems.map((item) => {
                const plainLineKey = cartLineKey(item.id, []);
                const plainLine = cartLines.find((line) => line.key === plainLineKey);
                const plainQuantity = plainLine?.quantity ?? 0;
                const itemQuantity = cartLines
                  .filter((line) => line.menu_item_id === item.id)
                  .reduce((sum, line) => sum + line.quantity, 0);
                const itemHasAddons = hasAddons(item);

                return (
                  <div key={item.id} className="flex items-center justify-between gap-4 rounded-2xl p-1 transition hover:bg-zinc-50">
                    <button
                      type="button"
                      onClick={() => handleMenuItemTap(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-bold text-zinc-950">{item.name}</p>
                      <p className="text-xs font-semibold text-zinc-500">
                        {formatMc(item.price_mc)} MC base
                        {itemHasAddons ? ` • ${item.addons.length} extras` : ""}
                      </p>
                      {itemQuantity > 0 ? (
                        <p className="mt-1 text-xs font-black text-orange-600">
                          {itemQuantity} on ticket
                        </p>
                      ) : null}
                    </button>

                    {itemHasAddons ? (
                      <button
                        type="button"
                        onClick={() => setBuilderItem(item)}
                        className="flex h-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500 px-4 text-sm font-black text-white shadow-sm"
                      >
                        Customize
                      </button>
                    ) : (
                      <div className="flex shrink-0 items-center gap-2 rounded-2xl bg-zinc-100 p-1">
                        <button
                          type="button"
                          onClick={() => updateCartLineQuantity(plainLineKey, plainQuantity - 1)}
                          className="flex size-9 items-center justify-center rounded-xl bg-white text-zinc-700 shadow-sm disabled:opacity-40"
                          disabled={plainQuantity === 0}
                        >
                          <Minus className="size-4" />
                        </button>
                        <span className="w-6 text-center text-sm font-black">{plainQuantity}</span>
                        <button
                          type="button"
                          onClick={() => handleMenuItemTap(item)}
                          className="flex size-9 items-center justify-center rounded-xl bg-zinc-950 text-white shadow-sm"
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-dashed border-zinc-200 pt-4">
              {ticketItems.length > 0 ? (
                <div className="space-y-2">
                  {ticketItems.map((item) => (
                    <div key={item.key} className="flex items-start justify-between gap-4 text-sm">
                      <span className="min-w-0 text-zinc-500">
                        <span className="block">
                          {item.quantity}x {item.name}
                        </span>
                        {item.selected_addons?.length ? (
                          <span className="mt-1 block truncate text-xs font-semibold text-zinc-400">
                            + {item.selected_addons.map((addon) => addon.name).join(", + ")}
                          </span>
                        ) : null}
                      </span>
                      <span className="font-bold text-zinc-950">{formatMc(item.lineTotal)} MC</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm font-semibold text-zinc-500">
                  Add at least one item to start your ticket.
                </p>
              )}

              <div className="mt-4 space-y-2 rounded-3xl bg-zinc-950 p-4 text-white">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Subtotal</span>
                  <span className="font-bold">{formatMc(subtotal)} MC</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Delivery fee</span>
                  <span className="font-bold">{isDeliveryFeeKnown ? `${formatMc(deliveryFeeMc)} MC` : "Unavailable"}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-3 text-xl font-black">
                  <span>Total</span>
                  <span>{formatMc(finalTotal)} MC</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] bg-white p-5 shadow-xl shadow-zinc-950/5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-orange-100 text-orange-700">
              <MapPin className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight">Logistics</h2>
              <p className="text-xs font-semibold text-zinc-500">Choose a campus drop-off point.</p>
            </div>
          </div>

          <label className="mt-5 block">
            <span className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">
              Drop-off location
            </span>
            <select
              value={dropoffLocationId}
              onChange={(event) => setDropoffLocationId(event.target.value)}
              required
              className="mt-2 h-14 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-bold text-zinc-950 outline-none transition focus:border-orange-300 focus:ring-4 focus:ring-orange-100"
            >
              <option value="">Select campus drop-off zone</option>
              {dropoffLocations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name} - {formatDropoffZone(location.zone)}
                </option>
              ))}
            </select>
          </label>

          {selectedLocation ? (
            <p className="mt-3 rounded-2xl bg-orange-50 px-4 py-3 text-sm font-semibold text-orange-800">
              {formatDropoffSelectionPreview(selectedLocation, dropoffRoomNote)}
            </p>
          ) : null}

          <label className="mt-4 block">
            <span className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">
              Specific room / block number
            </span>
            <input
              value={dropoffRoomNote}
              onChange={(event) => setDropoffRoomNote(event.target.value)}
              placeholder="Room 21, Block B, outside the hall gate..."
              className="mt-2 h-13 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-orange-300 focus:ring-4 focus:ring-orange-100"
            />
          </label>

          <label className="mt-4 block">
            <span className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">
              Notes for the kitchen (optional)
            </span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Less pepper, extra shito, no onions..."
              className="mt-2 min-h-28 w-full resize-none rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-orange-300 focus:ring-4 focus:ring-orange-100"
            />
          </label>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-zinc-200 bg-white/95 px-4 py-4 shadow-[0_-20px_50px_rgba(15,23,42,0.12)] backdrop-blur-xl">
        <div className="mx-auto max-w-lg">
          <div className="mb-3 flex items-center justify-between rounded-2xl bg-zinc-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <Wallet className="size-4 text-zinc-500" />
              <span className="text-xs font-black uppercase tracking-[0.16em] text-zinc-400">
                Wallet
              </span>
            </div>
            <span className="text-sm font-black text-zinc-950">
              {isWalletLoading ? "Checking..." : `${formatMc(availableBalance)} MC`}
            </span>
          </div>

          {deficit > 0 ? (
            <div className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
              You need {formatMc(deficit)} MC more to place this order.
            </div>
          ) : null}

          {deficit > 0 ? (
            <a
              href="/account/wallet"
              className="flex h-14 w-full items-center justify-center rounded-2xl bg-red-600 text-base font-black text-white shadow-lg shadow-red-600/20"
            >
              Top Up Meal Credits
            </a>
          ) : (
            <button
              type="submit"
              disabled={!canPay}
              className="h-14 w-full rounded-2xl bg-orange-500 text-base font-black text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:shadow-none"
            >
              {isSubmitting ? "Placing order..." : `Pay ${formatMc(finalTotal)} MC`}
            </button>
          )}
        </div>
      </div>

      {builderItem ? (
        <ItemBuilderModal
          item={builderItem}
          onClose={() => setBuilderItem(null)}
          onAddToCart={handleBuilderAddToCart}
        />
      ) : null}
    </form>
  );
}
