import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isSupabaseAdminConfigured } from "@/lib/utils/env";

export function createAdminClient() {
  if (typeof window !== "undefined") throw new Error("createAdminClient() must never be called in the browser.");
  if (!isSupabaseAdminConfigured()) return null;
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
