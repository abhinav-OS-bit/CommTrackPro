import { createClient } from '@/lib/supabase/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function getMeServer() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.access_token) return null;

  const res = await fetch(`${API_URL}/api/auth/me`, {
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
    },
    // Prevent caching for auth checks to ensure fresh data
    cache: 'no-store',
  });

  if (!res.ok) return null;
  return res.json();
}
