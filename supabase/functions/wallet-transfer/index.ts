import { requirePost, jsonResponse, readJson } from "../_shared/http.ts";
import { callBackendRpc, parseTransferPayload } from "../_shared/wallet-flow.ts";

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    const body = await readJson<unknown>(request);
    const payload = parseTransferPayload(body);
    const result = await callBackendRpc("transfer_wallet_credits", payload);

    return jsonResponse({ data: result });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
