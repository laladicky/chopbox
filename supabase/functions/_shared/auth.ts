import { createClient } from "npm:@supabase/supabase-js@2";
import { createServiceRoleClient } from "./service-role.ts";

function userEmailVerified(user: Record<string, unknown> | null | undefined) {
  if (!user) {
    return false;
  }

  const metadata = user.user_metadata as Record<string, unknown> | undefined;

  return Boolean(
    user.email_confirmed_at
      || user.confirmed_at
      || user.email_verified
      || metadata?.email_verified,
  );
}

export async function requireAuthenticatedUser(request: Request) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authorization = request.headers.get("Authorization");

  if (!supabaseUrl || !anonKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
  }

  if (!authorization) {
    throw new Error("Missing Authorization header");
  }

  const bearerPrefix = "Bearer ";
  const accessToken = authorization.startsWith(bearerPrefix)
    ? authorization.slice(bearerPrefix.length).trim()
    : authorization.trim();

  if (!accessToken) {
    throw new Error("Missing Bearer token");
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await supabase.auth.getUser(accessToken);

  if (error || !data.user) {
    throw new Error("Authentication required");
  }

  return data.user;
}

export function requireVerifiedUser(user: Record<string, unknown>, message = "Please verify your email to continue.") {
  if (!userEmailVerified(user)) {
    throw new Error(message);
  }
}

export async function requireAdminUser(user: Record<string, unknown>) {
  const userId = typeof user.id === "string" ? user.id : "";

  if (!userId) {
    throw new Error("Authentication required");
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data || !["admin", "super_admin"].includes(String(data.role))) {
    throw new Error("Admin access required");
  }

  return data;
}
