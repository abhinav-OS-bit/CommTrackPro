import { createClient } from '@supabase/supabase-js';

/**
 * Supabase client using the service-role key.
 * Used for privileged operations like uploading to storage buckets.
 */
export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);
