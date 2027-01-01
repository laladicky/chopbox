import { useCallback, useEffect, useState } from "react";
import {
  getDeliveryFeeMc,
  getDropoffLocations,
  getVendorMenuItems,
  placeOrder,
} from "@/services/api";
import { getSuspendedVendorIds } from "@/services/suspensions";

export function useCheckoutData(vendorProfileId) {
  const [menuItems, setMenuItems] = useState([]);
  const [dropoffLocations, setDropoffLocations] = useState([]);
  const [deliveryFeeMc, setDeliveryFeeMc] = useState(null);
  const [isVendorSuspended, setIsVendorSuspended] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(vendorProfileId));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [orderResult, setOrderResult] = useState(null);

  useEffect(() => {
    if (!vendorProfileId) return;

    const loadCheckoutData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [items, locations, suspendedIds, feeMc] = await Promise.all([
          getVendorMenuItems(vendorProfileId),
          getDropoffLocations(),
          getSuspendedVendorIds(),
          getDeliveryFeeMc(),
        ]);

        setMenuItems((items || []).filter((item) => item.is_active !== false));
        setDropoffLocations(locations || []);
        setDeliveryFeeMc(feeMc);
        setIsVendorSuspended(suspendedIds.has(vendorProfileId));
      } catch (err) {
        setError(err.message || "Unable to load checkout data.");
      } finally {
        setIsLoading(false);
      }
    };

    loadCheckoutData();
  }, [vendorProfileId]);

  const submitOrder = useCallback(
    async ({
      items,
      scheduledFor = null,
      dropoffLocationId,
      dropoffRoomNote = "",
      note = "",
    }) => {
      setIsSubmitting(true);
      setError(null);

      try {
        const payload = {
          vendor_profile_id: vendorProfileId,
          items: items.map((item) => ({
            menu_item_id: item.menu_item_id,
            quantity: item.quantity,
            selected_addons: Array.isArray(item.selected_addons)
              ? item.selected_addons.map((addon) => ({ id: addon.id }))
              : [],
          })),
          delivery_fee_mc: Number(deliveryFeeMc),
          scheduled_for: scheduledFor || null,
          dropoff_location_id: dropoffLocationId,
          dropoff_room_note: dropoffRoomNote.trim() || null,
          note: note.trim() || null,
          metadata: {
            client_request_key: crypto.randomUUID(),
          },
        };

        const result = await placeOrder(payload);
        setOrderResult(result);
        return { success: true, data: result };
      } catch (err) {
        const message = err.message || "Unable to place order.";
        setError(message);
        return { success: false, error: message };
      } finally {
        setIsSubmitting(false);
      }
    },
    [vendorProfileId, deliveryFeeMc]
  );

  return {
    menuItems,
    dropoffLocations,
    deliveryFeeMc,
    isVendorSuspended,
    isLoading,
    isSubmitting,
    error,
    orderResult,
    submitOrder,
  };
}
