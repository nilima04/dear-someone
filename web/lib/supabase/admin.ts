import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client. It skips row-level security, so it is ONLY used on the server,
 * and only after the code has checked who the user is.
 */
export function supabaseAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
