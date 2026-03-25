import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";

function requireWholeNumber(value: unknown, fieldName: string) {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new Error(`${fieldName} must be an integer`);
  }

  return value;
}

function parsePayload(body: unknown) {
  const payload = body as Record<string, unknown>;

  return {
    p_max_orders_per_vendor: requireWholeNumber(payload.max_orders_per_vendor, "max_orders_per_vendor"),
    p_max_batch_size: requireWholeNumber(payload.max_batch_size, "max_batch_size"),
    p_rider_job_limit: requireWholeNumber(payload.rider_job_limit, "rider_job_limit"),
  };
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parsePayload(body);

    const result = await callBackendRpc("admin_update_operational_settings", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
