import { JWT } from "npm:google-auth-library@9";
import { createServiceRoleClient } from "./service-role.ts";

type PushRole = "student" | "vendor" | "rider" | "admin";

type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  data?: Record<string, string | number | boolean | null | undefined>;
};

type PushTarget = {
  profileIds?: string[];
  role?: PushRole;
};

type PushDeviceRow = {
  id: string;
  profile_id: string;
  role: PushRole;
  install_scope: string;
  fcm_token: string;
  notifications_enabled: boolean;
};

function readFirebaseServiceAccount() {
  const projectId = Deno.env.get("FIREBASE_PROJECT_ID")?.trim();
  const clientEmail = Deno.env.get("FIREBASE_CLIENT_EMAIL")?.trim();
  const privateKey = Deno.env.get("FIREBASE_PRIVATE_KEY")?.replace(/\\n/g, "\n").trim();

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  return {
    projectId,
    clientEmail,
    privateKey,
  };
}

async function getAccessToken() {
  const serviceAccount = readFirebaseServiceAccount();

  if (!serviceAccount) {
    return null;
  }

  const jwtClient = new JWT({
    email: serviceAccount.clientEmail,
    key: serviceAccount.privateKey,
    scopes: ["https://www.googleapis.com/auth/firebase.messaging"],
  });

  const credentials = await jwtClient.authorize();

  if (!credentials.access_token) {
    throw new Error("Could not generate an FCM access token.");
  }

  return {
    projectId: serviceAccount.projectId,
    accessToken: credentials.access_token,
  };
}

function stringifyPayloadData(payload: PushPayload) {
  const baseData: Record<string, string> = {
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/",
    tag: payload.tag ?? "chopbox-update",
    icon: payload.icon ?? "/icons/chopbox-icon-192.png",
  };

  for (const [key, value] of Object.entries(payload.data ?? {})) {
    if (value == null) {
      continue;
    }

    baseData[key] = String(value);
  }

  return baseData;
}

async function fetchPushDevices(target: PushTarget) {
  const supabase = createServiceRoleClient();
  let query = supabase
    .from("push_device_tokens")
    .select("id, profile_id, role, install_scope, fcm_token, notifications_enabled")
    .eq("notifications_enabled", true);

  if (target.profileIds?.length) {
    query = query.in("profile_id", target.profileIds);
  }

  if (target.role) {
    query = query.eq("role", target.role);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  const seenTokens = new Set<string>();
  return (data ?? []).filter((row) => {
    const normalizedToken = String(row.fcm_token ?? "").trim();

    if (!normalizedToken || seenTokens.has(normalizedToken)) {
      return false;
    }

    seenTokens.add(normalizedToken);
    return true;
  }) as PushDeviceRow[];
}

async function pruneInvalidDeviceIds(deviceIds: string[]) {
  if (deviceIds.length === 0) {
    return;
  }

  const supabase = createServiceRoleClient();
  await supabase
    .from("push_device_tokens")
    .delete()
    .in("id", deviceIds);
}

export async function sendPushNotification(target: PushTarget, payload: PushPayload) {
  const auth = await getAccessToken();

  if (!auth) {
    return { sent: 0, skipped: "missing-firebase-config" };
  }

  const devices = await fetchPushDevices(target);

  if (devices.length === 0) {
    return { sent: 0, skipped: "no-devices" };
  }

  const invalidDeviceIds: string[] = [];
  let sent = 0;

  for (const device of devices) {
    try {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${auth.projectId}/messages:send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token: device.fcm_token,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: stringifyPayloadData(payload),
            webpush: {
              fcm_options: {
                link: payload.url ?? device.install_scope ?? "/",
              },
              notification: {
                icon: payload.icon ?? "/icons/chopbox-icon-192.png",
                badge: payload.icon ?? "/icons/chopbox-icon-192.png",
                tag: payload.tag ?? "chopbox-update",
              },
            },
          },
        }),
      });

      if (response.ok) {
        sent += 1;
        continue;
      }

      const bodyText = await response.text();
      if (bodyText.includes("UNREGISTERED") || bodyText.includes("registration-token-not-registered")) {
        invalidDeviceIds.push(device.id);
      }
    } catch {
      // Push should be best-effort and never block core order operations.
    }
  }

  await pruneInvalidDeviceIds(invalidDeviceIds);

  return { sent };
}

export async function getOrderPushContext(orderId: string) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, order_code, student_profile_id, vendor_profile_id, rider_profile_id, status")
    .eq("id", orderId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
