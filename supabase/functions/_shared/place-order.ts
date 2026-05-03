type PlaceOrderPayload = {
  p_vendor_profile_id: string;
  p_items: Array<{
    menu_item_id: string;
    quantity: number;
    selected_addons: Array<{
      id: string;
    }>;
  }>;
  p_delivery_fee_mc: number;
  p_scheduled_for: string | null;
  p_dropoff_location_id: string;
  p_dropoff_room_note: string | null;
  p_note: string | null;
  p_metadata: Record<string, unknown>;
};

function assertForbiddenSettlementFieldsAbsent(payload: Record<string, unknown>) {
  const forbiddenFields = [
    "gross_order_amount",
    "platform_fee_amount",
    "vendor_net_amount",
    "platform_fee_rate",
    "rider_earning_amount",
    "rider_earning_currency",
    "rider_earning_status",
    "rider_earned_at",
    "settlement_locked",
  ];

  for (const fieldName of forbiddenFields) {
    if (payload[fieldName] !== undefined) {
      throw new Error(`${fieldName} is backend-controlled`);
    }
  }
}

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

function requireNonNegativeAmount(value: unknown, fieldName: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${fieldName} must be 0 or greater`);
  }

  return Number(value.toFixed(2));
}

function optionalString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") {
    throw new Error("note must be a string");
  }
  return value;
}

function optionalTrimmedText(value: unknown, fieldName: string, maxLength: number): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new Error(`${fieldName} must be a string`);
  }

  const trimmed = value.trim();

  if (!trimmed) return null;

  if (trimmed.length > maxLength) {
    throw new Error(`${fieldName} must be ${maxLength} characters or fewer`);
  }

  return trimmed;
}

function optionalDatetime(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new Error("scheduled_for must be a datetime string");
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error("scheduled_for must be a valid datetime");
  }

  return parsed.toISOString();
}

function optionalMetadata(value: unknown): Record<string, unknown> {
  if (value == null) return {};
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("metadata must be a JSON object");
  }
  return value as Record<string, unknown>;
}

function requireItems(value: unknown) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("items must be a non-empty array");
  }

  return value.map((item, index) => {
    if (typeof item !== "object" || item == null || Array.isArray(item)) {
      throw new Error(`items[${index}] must be an object`);
    }

    const record = item as Record<string, unknown>;
    const quantity = record.quantity;
    const rawSelectedAddons = record.selected_addons ?? [];

    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity <= 0) {
      throw new Error(`items[${index}].quantity must be a positive integer`);
    }

    if (!Array.isArray(rawSelectedAddons)) {
      throw new Error(`items[${index}].selected_addons must be an array`);
    }

    return {
      menu_item_id: requireUuid(record.menu_item_id, `items[${index}].menu_item_id`),
      quantity,
      selected_addons: rawSelectedAddons.map((addon, addonIndex) => {
        if (typeof addon !== "object" || addon == null || Array.isArray(addon)) {
          throw new Error(`items[${index}].selected_addons[${addonIndex}] must be an object`);
        }

        const addonRecord = addon as Record<string, unknown>;

        return {
          id: requireUuid(addonRecord.id, `items[${index}].selected_addons[${addonIndex}].id`),
        };
      }),
    };
  });
}

export function parsePlaceOrderPayload(body: unknown): PlaceOrderPayload {
  const payload = body as Record<string, unknown>;
  assertForbiddenSettlementFieldsAbsent(payload);

  return {
    p_vendor_profile_id: requireUuid(payload.vendor_profile_id, "vendor_profile_id"),
    p_items: requireItems(payload.items),
    p_delivery_fee_mc: requireNonNegativeAmount(payload.delivery_fee_mc ?? 0, "delivery_fee_mc"),
    p_scheduled_for: optionalDatetime(payload.scheduled_for),
    p_dropoff_location_id: requireUuid(payload.dropoff_location_id, "dropoff_location_id"),
    p_dropoff_room_note: optionalTrimmedText(payload.dropoff_room_note, "dropoff_room_note", 120),
    p_note: optionalString(payload.note),
    p_metadata: optionalMetadata(payload.metadata),
  };
}
