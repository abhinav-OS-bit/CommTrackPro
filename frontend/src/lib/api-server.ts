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
    // Allow Next.js to cache this for 60 seconds (was 'no-store' which always hit backend)
    next: { revalidate: 60 },
  });

  if (!res.ok) return null;
  return res.json();
}

export async function getDashboardServer() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.access_token) return null;

  const res = await fetch(`${API_URL}/api/dashboard`, {
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
    },
    next: { revalidate: 60 },
  });

  if (!res.ok) return null;
  return res.json();
}

export async function getCarriersServer() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.access_token) return [];

  const res = await fetch(`${API_URL}/api/carriers?includeArchived=false`, {
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
    },
    next: { revalidate: 60 },
  });

  if (!res.ok) return [];
  return res.json();
}
