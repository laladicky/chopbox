import { requirePost, jsonResponse } from "../_shared/http.ts";
import { requireAdminUser, requireAuthenticatedUser } from "../_shared/auth.ts";
import { createServiceRoleClient } from "../_shared/service-role.ts";
import { createTransferRecipient, initiateTransfer } from "../_shared/paystack.ts";

type PayoutRequest = {
  id: string;
  beneficiary_profile_id: string;
  beneficiary_role: string;
  total_amount_mc: number;
  payout_reference: string | null;
};

type BeneficiaryProfile = {
  id: string;
  role: string;
  full_name: string | null;
  business_name: string | null;
  momo_network: string | null;
  momo_number: string | null;
  paystack_recipient_code: string | null;
};

function buildTransferReference(payoutRequestId: string) {
  const compactId = payoutRequestId.replace(/-/g, "").slice(0, 24).toLowerCase();
  return `cbxpo-${Date.now()}-${compactId}`.slice(0, 50);
}

async function resolveActorProfileId(request: Request) {
  const processSecret = Deno.env.get("PAYOUT_PROCESS_SECRET");
  const providedSecret = request.headers.get("x-process-secret") ?? request.headers.get("x-cron-secret");

  if (processSecret && providedSecret === processSecret) {
    const configuredActor = Deno.env.get("PAYOUT_ADMIN_PROFILE_ID");

    if (configuredActor) {
      return configuredActor;
    }

    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data?.id) {
      throw new Error("No admin profile found for automated payout processing");
    }

    return data.id;
  }

  const user = await requireAuthenticatedUser(request);
  const adminProfile = await requireAdminUser(user);

  return adminProfile.id;
}

function beneficiaryName(profile: BeneficiaryProfile) {
  return profile.business_name || profile.full_name || "ChopBox Partner";
}

Deno.serve(async (request) => {
  const earlyResponse = requirePost(request);
  if (earlyResponse) return earlyResponse;

  try {
    await resolveActorProfileId(request);
    const supabase = createServiceRoleClient();

    const { data: payoutRequests, error: payoutError } = await supabase
      .from("payout_requests")
      .select("id, beneficiary_profile_id, beneficiary_role, total_amount_mc, payout_reference")
      .eq("status", "approved")
      .is("payout_reference", null)
      .order("approved_at", { ascending: true });

    if (payoutError) {
      throw new Error(payoutError.message);
    }

    const results = [];

    for (const payout of (payoutRequests ?? []) as PayoutRequest[]) {
      try {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("id, role, full_name, business_name, momo_network, momo_number, paystack_recipient_code")
          .eq("id", payout.beneficiary_profile_id)
          .single();

        if (profileError || !profile) {
          throw new Error(profileError?.message ?? "Beneficiary profile not found");
        }

        const beneficiary = profile as BeneficiaryProfile;

        if (!beneficiary.momo_network || !beneficiary.momo_number) {
          throw new Error("Beneficiary is missing Mobile Money payout details");
        }

        let recipientCode = beneficiary.paystack_recipient_code;

        if (!recipientCode) {
          recipientCode = await createTransferRecipient(
            beneficiaryName(beneficiary),
            beneficiary.momo_number,
            beneficiary.momo_network,
          );

          const { error: recipientUpdateError } = await supabase
            .from("profiles")
            .update({
              paystack_recipient_code: recipientCode,
              updated_at: new Date().toISOString(),
            })
            .eq("id", beneficiary.id);

          if (recipientUpdateError) {
            throw new Error(recipientUpdateError.message);
          }
        }

        const transferReference = buildTransferReference(payout.id);
        const transferResponse = await initiateTransfer(
          Number(payout.total_amount_mc),
          recipientCode,
          transferReference,
        );

        const { error: payoutUpdateError } = await supabase
          .from("payout_requests")
          .update({
            payout_reference: transferReference,
            admin_note: "Paystack transfer initiated. Awaiting transfer.success webhook.",
          })
          .eq("id", payout.id)
          .eq("status", "approved")
          .is("payout_reference", null);

        if (payoutUpdateError) {
          throw new Error(payoutUpdateError.message);
        }

        results.push({
          payout_request_id: payout.id,
          transfer_reference: transferReference,
          paystack_status: transferResponse?.data?.status ?? null,
          status: "initiated",
        });
      } catch (error) {
        results.push({
          payout_request_id: payout.id,
          status: "failed_to_initiate",
          error: error instanceof Error ? error.message : "Unexpected error",
        });
      }
    }

    return jsonResponse({
      data: {
        processed: results.length,
        results,
      },
    });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected error" }, 400);
  }
});
