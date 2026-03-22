type SettlementInitializationPayload = {
  p_order_id: string;
};

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value.trim();
}

function assertBackendControlledFieldsAbsent(payload: Record<string, unknown>) {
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

export function computeSettlement(gross: number, feeRate = 0.05) {
  if (!Number.isFinite(gross) || gross < 0) {
    throw new Error("gross must be 0 or greater");
  }

  if (!Number.isFinite(feeRate) || feeRate < 0 || feeRate > 1) {
    throw new Error("feeRate must be between 0 and 1");
  }

  const grossOrderAmount = roundMoney(gross);
  const platformFeeRate = Number(feeRate.toFixed(4));
  const platformFeeAmount = roundMoney(grossOrderAmount * platformFeeRate);
  const vendorNetAmount = roundMoney(grossOrderAmount - platformFeeAmount);

  return {
    gross_order_amount: grossOrderAmount,
    platform_fee_amount: platformFeeAmount,
    vendor_net_amount: vendorNetAmount,
    platform_fee_rate: platformFeeRate,
  };
}

export function parseSettlementInitializationPayload(body: unknown): SettlementInitializationPayload {
  const payload = body as Record<string, unknown>;

  assertBackendControlledFieldsAbsent(payload);

  return {
    p_order_id: requireUuid(payload.order_id, "order_id"),
  };
}

export function assertNoClientSettlementFields(body: unknown) {
  assertBackendControlledFieldsAbsent(body as Record<string, unknown>);
}
