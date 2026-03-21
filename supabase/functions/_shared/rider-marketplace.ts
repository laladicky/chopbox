function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

export function parseRiderClaimPayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
  };
}
