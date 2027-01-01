import { useMemo, useState } from "react";
import { Check, Plus, X } from "lucide-react";

function formatMc(value) {
  const amount = Number(value || 0);
  return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
}

function addonKey(addon) {
  return String(addon?.id ?? addon?.name ?? "");
}

export default function ItemBuilderModal({ item, onClose, onAddToCart }) {
  const [selectedAddonIds, setSelectedAddonIds] = useState(() => new Set());
  const addons = Array.isArray(item?.addons) ? item.addons : [];
  const basePrice = Number(item?.price_mc ?? 0);

  const selectedAddons = useMemo(() => (
    addons.filter((addon) => selectedAddonIds.has(addonKey(addon)))
  ), [addons, selectedAddonIds]);

  const totalMc = useMemo(() => (
    basePrice + selectedAddons.reduce((sum, addon) => sum + Number(addon.price_mc ?? addon.price ?? 0), 0)
  ), [basePrice, selectedAddons]);

  function toggleAddon(addon) {
    const key = addonKey(addon);

    setSelectedAddonIds((current) => {
      const next = new Set(current);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }

  function handleAddToCart() {
    onAddToCart({
      item,
      selectedAddons,
      unitPrice: totalMc,
    });
  }

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 px-3 backdrop-blur-sm sm:items-center sm:py-6">
      <div className="max-h-[92vh] w-full max-w-lg overflow-hidden rounded-t-[2rem] bg-white text-zinc-950 shadow-2xl shadow-zinc-950/25 dark:bg-zinc-950 dark:text-white sm:rounded-[2rem]">
        <div className="max-h-[calc(92vh-5.5rem)] overflow-y-auto pb-4">
          <div className="relative aspect-[16/10] overflow-hidden bg-zinc-100 dark:bg-zinc-900">
            {item.image_url ? (
              <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(251,146,60,0.24),transparent_30%),linear-gradient(135deg,#fef3c7,#f4f4f5)] dark:bg-[radial-gradient(circle_at_30%_20%,rgba(251,146,60,0.18),transparent_30%),linear-gradient(135deg,#18181b,#09090b)]">
                <Plus className="size-10 text-orange-500" />
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-white/90 text-zinc-950 shadow-lg backdrop-blur transition hover:bg-white dark:bg-zinc-950/80 dark:text-white dark:hover:bg-zinc-900"
              aria-label="Close item builder"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-2xl font-black tracking-tight">{item.name}</h2>
                  <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                    {item.description || (addons.length > 0 ? "Customize this plate with extras before adding it to your ticket." : "")}
                  </p>
                </div>
                <div className="rounded-2xl bg-zinc-950 px-3 py-2 text-right text-white dark:bg-zinc-900">
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-zinc-400">Base</p>
                  <p className="text-lg font-black text-orange-300">{formatMc(basePrice)} MC</p>
                </div>
              </div>
            </div>

            {addons.length > 0 ? (
              <section>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
                  Extras & add-ons
                </p>
                <div className="mt-3 space-y-2">
                  {addons.map((addon) => {
                    const key = addonKey(addon);
                    const isSelected = selectedAddonIds.has(key);

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleAddon(addon)}
                        className={`flex min-h-16 w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition ${
                          isSelected
                            ? "border-orange-300 bg-orange-50 shadow-sm dark:border-orange-400/50 dark:bg-orange-950/30"
                            : "border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-black">{addon.name}</span>
                          <span className="mt-1 block text-xs font-bold text-zinc-500 dark:text-zinc-400">
                            + {formatMc(addon.price_mc ?? addon.price)} MC
                          </span>
                        </span>
                        <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border transition ${
                          isSelected
                            ? "border-orange-500 bg-orange-500 text-white"
                            : "border-zinc-300 bg-white text-transparent dark:border-zinc-700 dark:bg-zinc-950"
                        }`}
                        >
                          <Check className="size-4" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null}
          </div>
        </div>

        <div className="border-t border-zinc-200 bg-white/95 p-4 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-950/95">
          <button
            type="button"
            onClick={handleAddToCart}
            className="flex h-14 w-full items-center justify-center rounded-2xl bg-orange-500 text-base font-black text-white shadow-lg shadow-orange-500/20 transition hover:bg-orange-600"
          >
            Add 1 to Cart • {formatMc(totalMc)} MC
          </button>
        </div>
      </div>
    </div>
  );
}
