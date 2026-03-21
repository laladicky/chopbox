type DeliveryConfirmationPayload = {
  p_order_id: string;
  p_delivery_pin: string;
  p_note: string | null;
  p_metadata: Record<string, unknown>;
};

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

function requirePin(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error("delivery_pin is required");
  }

  return value.trim();
}

function optionalString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") {
    throw new Error("note must be a string");
  }
  return value;
}

function optionalMetadata(value: unknown): Record<string, unknown> {
  if (value == null) return {};
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("metadata must be a JSON object");
  }
  return value as Record<string, unknown>;
}

export function parseDeliveryConfirmationPayload(body: unknown): DeliveryConfirmationPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
    p_delivery_pin: requirePin(payload.delivery_pin),
    p_note: optionalString(payload.note),
    p_metadata: optionalMetadata(payload.metadata),
  };
}
