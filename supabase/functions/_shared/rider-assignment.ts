type RiderAssignmentPayload = {
  p_order_id: string;
  p_rider_profile_id: string;
  p_note: string | null;
  p_metadata: Record<string, unknown>;
};

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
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

export function parseRiderAssignmentPayload(body: unknown): RiderAssignmentPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
    p_rider_profile_id: requireUuid(payload.rider_profile_id, "rider_profile_id"),
    p_note: optionalString(payload.note),
    p_metadata: optionalMetadata(payload.metadata),
  };
}
