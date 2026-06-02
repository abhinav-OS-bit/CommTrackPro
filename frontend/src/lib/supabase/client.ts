import { createBrowserClient } from '@supabase/ssr';

// Memoize the Supabase browser client — creating a new one on every call
// is wasteful (allocates a new auth listener, new HTTP state, etc.)
let cachedClient: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (!cachedClient) {
    cachedClient = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }
  return cachedClient;
}
