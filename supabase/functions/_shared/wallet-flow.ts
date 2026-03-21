import { createServiceRoleClient } from "./service-role.ts";

type RpcArgs = Record<string, unknown>;

function requireUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

function requirePositiveAmount(value: unknown, fieldName: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive number`);
  }

  return Number(value.toFixed(2));
}

function optionalString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") {
    throw new Error("Optional text fields must be strings");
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

export async function callBackendRpc(functionName: string, args: RpcArgs) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.rpc(functionName, args);

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export function parseTopupPayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  return {
    p_payment_transaction_id: requireUuid(payload.payment_transaction_id, "payment_transaction_id"),
    p_description: optionalString(payload.description),
    p_metadata: optionalMetadata(payload.metadata),
  };
}

export function parseTransferPayload(body: unknown) {
  const payload = body as Record<string, unknown>;
  const transferType = payload.transfer_type ?? "gift";

  if (transferType !== "gift" && transferType !== "funding") {
    throw new Error("transfer_type must be gift or funding");
  }

  return {
    p_from_wallet_account_id: requireUuid(payload.from_wallet_account_id, "from_wallet_account_id"),
    p_to_wallet_account_id: requireUuid(payload.to_wallet_account_id, "to_wallet_account_id"),
    p_amount_mc: requirePositiveAmount(payload.amount_mc, "amount_mc"),
    p_transfer_type: transferType,
    p_initiated_by_profile_id: payload.initiated_by_profile_id == null
      ? null
      : requireUuid(payload.initiated_by_profile_id, "initiated_by_profile_id"),
    p_note: optionalString(payload.note),
    p_metadata: optionalMetadata(payload.metadata),
  };
}

export function parseOrderWalletPayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  return {
    p_wallet_account_id: requireUuid(payload.wallet_account_id, "wallet_account_id"),
    p_order_id: requireUuid(payload.order_id, "order_id"),
    p_amount_mc: requirePositiveAmount(payload.amount_mc, "amount_mc"),
    p_description: optionalString(payload.description),
    p_metadata: optionalMetadata(payload.metadata),
  };
}
