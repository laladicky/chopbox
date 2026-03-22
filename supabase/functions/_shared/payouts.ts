type RequestPayoutPayload = {
  p_requested_amount_ghs: number;
  p_requested_note: string | null;
};

type AdminPayoutPayload = {
  p_payout_request_id: string;
  p_admin_note: string | null;
  p_payout_reference?: string | null;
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
    throw new Error("Optional text fields must be strings");
  }
  return value;
}

function requirePositiveAmount(value: unknown, fieldName: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${fieldName} must be greater than 0`);
  }

  return Number(value.toFixed(2));
}

export function parseRequestPayoutPayload(body: unknown): RequestPayoutPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_requested_amount_ghs: requirePositiveAmount(payload.requested_amount_ghs, "requested_amount_ghs"),
    p_requested_note: optionalString(payload.requested_note),
  };
}

export function parseAdminPayoutPayload(body: unknown): AdminPayoutPayload {
  const payload = body as Record<string, unknown>;

  return {
    p_payout_request_id: requireUuid(payload.payout_request_id, "payout_request_id"),
    p_admin_note: optionalString(payload.admin_note),
    p_payout_reference: optionalString(payload.payout_reference),
  };
}
