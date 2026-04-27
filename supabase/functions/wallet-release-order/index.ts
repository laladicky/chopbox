import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { requireAdminUser, requireAuthenticatedUser } from "../_shared/auth.ts";
import { callBackendRpc, parseOrderWalletPayload } from "../_shared/wallet-flow.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const user = await requireAuthenticatedUser(request);
    await requireAdminUser(user);
    const body = await readJson<unknown>(request);
    const payload = parseOrderWalletPayload(body);
    const result = await callBackendRpc("release_order_credits", payload);

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
