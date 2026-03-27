import { UtensilsCrossed } from "lucide-react";

function visualSeed(value) {
  return String(value ?? "")
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function totalItemCount(order) {
  return (order?.order_items ?? []).reduce((sum, item) => sum + Math.max(0, Number(item?.quantity ?? 0)), 0);
}

export default function OrderFoodThumb({ order, compact = false }) {
  const toneClass = `tone-${(visualSeed(order?.id ?? order?.order_code ?? order?.order_items?.[0]?.item_name ?? "meal") % 4) + 1}`;
  const itemCount = totalItemCount(order);

  return (
    <div className={compact ? "order-food-thumb-shell compact" : "order-food-thumb-shell"} aria-hidden="true">
      <span className={`food-thumb order-food-thumb ${toneClass} ${compact ? "compact" : ""}`.trim()}>
        <UtensilsCrossed size={compact ? 15 : 17} strokeWidth={1.9} />
      </span>
      {itemCount > 0 ? <span className="order-food-thumb-badge">{itemCount}</span> : null}
    </div>
  );
}
