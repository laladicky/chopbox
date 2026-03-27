import { UtensilsCrossed } from "lucide-react";

function visualSeed(value) {
  return String(value ?? "")
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function totalItemCount(order) {
  return (order?.order_items ?? []).reduce((sum, item) => sum + Math.max(0, Number(item?.quantity ?? 0)), 0);
}

function primaryItemName(order) {
  const items = order?.order_items ?? [];
  if (items.length === 0) return null;
  const first = items.reduce((top, item) => (Number(item?.quantity ?? 0) >= Number(top?.quantity ?? 0) ? item : top), items[0]);
  return first?.item_name ?? null;
}

function initials(value) {
  return String(value ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "CB";
}

export default function OrderFoodThumb({ order, compact = false }) {
  const toneClass = `tone-${(visualSeed(order?.id ?? order?.order_code ?? order?.order_items?.[0]?.item_name ?? "meal") % 4) + 1}`;
  const itemCount = totalItemCount(order);
  const firstName = primaryItemName(order);
  const hasImage = Boolean(order?.order_items?.[0]?.image_url);
  const imageUrl = order?.order_items?.[0]?.image_url;

  if (compact) {
    return (
      <div className="order-food-thumb-shell compact" aria-hidden="true">
        {hasImage ? (
          <div className="food-thumb order-food-thumb compact menu-photo-thumb">
            <img src={imageUrl} alt="" loading="lazy" />
          </div>
        ) : (
          <span className={`food-thumb order-food-thumb ${toneClass} compact`}>
            {firstName ? initials(firstName) : <UtensilsCrossed size={15} strokeWidth={1.9} />}
          </span>
        )}
        {itemCount > 0 ? <span className="order-food-thumb-badge">{itemCount}</span> : null}
      </div>
    );
  }

  return (
    <div className="order-food-thumb-shell" aria-hidden="true">
      {hasImage ? (
        <div className={`food-thumb order-food-thumb ${toneClass} menu-photo-thumb`}>
          <img src={imageUrl} alt="" loading="lazy" />
        </div>
      ) : (
        <span className={`food-thumb order-food-thumb ${toneClass}`}>
          <UtensilsCrossed size={17} strokeWidth={1.9} />
        </span>
      )}
      {itemCount > 0 ? <span className="order-food-thumb-badge">{itemCount}</span> : null}
    </div>
  );
}
