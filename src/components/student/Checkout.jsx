import { useMemo, useState } from "react";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import { useCheckoutData } from "@/hooks/useCheckoutData";

export default function Checkout({ vendorProfileId, vendorName = "Campus Kitchen" }) {
  const {
    menuItems,
    dropoffLocations,
    isLoading,
    isSubmitting,
    error,
    orderResult,
    submitOrder,
  } = useCheckoutData(vendorProfileId);

  const [quantities, setQuantities] = useState({});
  const [dropoffLocationId, setDropoffLocationId] = useState("");
  const [dropoffRoomNote, setDropoffRoomNote] = useState("");
  const [note, setNote] = useState("");

  const selectedItems = useMemo(
    () =>
      Object.entries(quantities)
        .filter(([, quantity]) => quantity > 0)
        .map(([menuItemId, quantity]) => ({
          menu_item_id: menuItemId,
          quantity,
        })),
    [quantities]
  );

  const subtotal = useMemo(() => {
    return menuItems.reduce((sum, item) => {
      const quantity = quantities[item.id] || 0;
      return sum + Number(item.price_mc || 0) * quantity;
    }, 0);
  }, [menuItems, quantities]);

  const deliveryFeeMc = 0;
  const total = subtotal + deliveryFeeMc;

  const updateQuantity = (itemId, nextQuantity) => {
    setQuantities((current) => ({
      ...current,
      [itemId]: Math.max(0, nextQuantity),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    await submitOrder({
      items: selectedItems,
      deliveryFeeMc,
      dropoffLocationId,
      dropoffRoomNote,
      note,
    });
  };

  if (!vendorProfileId) {
    return <div className="p-6 text-sm text-red-600">Missing vendor.</div>;
  }

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading checkout...</div>;
  }

  if (orderResult) {
    return (
      <div className="min-h-screen bg-[#fafafa] px-4 py-6">
        <div className="mx-auto max-w-md rounded-3xl bg-white p-6 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-zinc-950">Order placed</h1>
          <p className="mt-2 text-sm text-zinc-500">
            Your Meal Credits have been reserved and the kitchen has received your order.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="min-h-screen bg-[#fafafa] px-4 pb-28 pt-5">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center gap-3">
          <button type="button" className="rounded-full bg-white p-2 shadow-sm">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-orange-500">
              Checkout
            </p>
            <h1 className="text-xl font-bold text-zinc-950">{vendorName}</h1>
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-zinc-950">Your items</h2>

          <div className="mt-4 space-y-3">
            {menuItems.map((item) => {
              const quantity = quantities[item.id] || 0;

              return (
                <div key={item.id} className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-zinc-950">{item.name}</p>
                    <p className="text-sm text-zinc-500">{Number(item.price_mc || 0)} MC</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, quantity - 1)}
                      className="rounded-full border p-2"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, quantity + 1)}
                      className="rounded-full bg-zinc-950 p-2 text-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-zinc-950">Drop-off</h2>

          <select
            value={dropoffLocationId}
            onChange={(event) => setDropoffLocationId(event.target.value)}
            required
            className="mt-3 w-full rounded-2xl border bg-white px-4 py-3 text-sm"
          >
            <option value="">Select campus drop-off zone</option>
            {dropoffLocations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name || location.zone || location.label}
              </option>
            ))}
          </select>

          <input
            value={dropoffRoomNote}
            onChange={(event) => setDropoffRoomNote(event.target.value)}
            placeholder="Room, landmark, or pickup note"
            className="mt-3 w-full rounded-2xl border px-4 py-3 text-sm"
          />

          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional kitchen note"
            className="mt-3 min-h-24 w-full rounded-2xl border px-4 py-3 text-sm"
          />
        </section>

        <section className="rounded-3xl bg-zinc-950 p-5 text-white shadow-sm">
          <div className="flex justify-between text-sm">
            <span className="text-zinc-400">Subtotal</span>
            <span>{subtotal} MC</span>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span className="text-zinc-400">Delivery</span>
            <span>{deliveryFeeMc} MC</span>
          </div>
          <div className="mt-4 flex justify-between border-t border-white/10 pt-4 text-lg font-bold">
            <span>Total</span>
            <span>{total} MC</span>
          </div>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t bg-white/95 p-4 backdrop-blur">
        <button
          type="submit"
          disabled={isSubmitting || selectedItems.length === 0 || !dropoffLocationId}
          className="mx-auto block w-full max-w-md rounded-2xl bg-orange-500 px-5 py-4 font-semibold text-white disabled:cursor-not-allowed disabled:bg-zinc-300"
        >
          {isSubmitting ? "Placing order..." : `Place order • ${total} MC`}
        </button>
      </div>
    </form>
  );
}
