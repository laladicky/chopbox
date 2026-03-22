import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc } from "../_shared/wallet-flow.ts";
import { computeSettlement, parseSettlementInitializationPayload } from "../_shared/settlement.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    const body = await readJson<unknown>(request);
    const payload = parseSettlementInitializationPayload(body);

    const result = await callBackendRpc("initialize_order_settlement", {
      ...payload,
      p_actor_profile_id: user.id,
    });

    const settlement = computeSettlement(
      Number(result?.gross_order_amount ?? 0),
      Number(result?.platform_fee_rate ?? 0.05),
    );

    return jsonResponse({
      data: {
        ...result,
        ...settlement,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
