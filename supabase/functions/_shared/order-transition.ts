type TransitionPayload = {
  p_order_id: string;
  p_next_status: string;
  p_note: string | null;
  p_reason: string | null;
  p_metadata: Record<string, unknown>;
};

type PickupConfirmationPayload = {
  p_order_id: string;
  p_order_code: string;
  p_note: string | null;
  p_metadata: Record<string, unknown>;
};

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

function requireStatus(value: unknown): string {
  const allowed = new Set([
    "accepted",
    "rejected",
    "preparing",
    "ready_for_pickup",
    "picked_up",
    "in_transit",
    "cancelled",
    "delivery_failed",
  ]);

  if (typeof value !== "string" || !allowed.has(value)) {
    throw new Error("next_status is invalid");
  }

  return value;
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

export function parseOrderTransitionPayload(body: unknown): TransitionPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
    p_next_status: requireStatus(payload.next_status),
    p_note: optionalString(payload.note),
    p_reason: optionalString(payload.reason),
    p_metadata: optionalMetadata(payload.metadata),
  };
}

export function parsePickupConfirmationPayload(body: unknown): PickupConfirmationPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
    p_order_code: requireUuid(payload.order_code, "order_code").trim().toUpperCase(),
    p_note: optionalString(payload.note),
    p_metadata: optionalMetadata(payload.metadata),
  };
}
