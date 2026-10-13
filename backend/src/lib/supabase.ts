import { createClient } from "@supabase/supabase-js";
import { env } from "../env";

/**
 * Supabase client using the service-role key.
 * Used for privileged operations like uploading to storage buckets.
 */
export const supabaseAdmin = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
);
