type EarningsAvailabilityPayload = {
  p_order_id: string;
};

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

export function parseEarningsAvailabilityPayload(body: unknown): EarningsAvailabilityPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
  };
}
