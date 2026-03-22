import { createClient } from "npm:@supabase/supabase-js@2";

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
