import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Toaster } from '@/components/ui/sonner';
import QueryProvider from '@/components/providers/QueryProvider';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface MeResponse {
  name: string;
  email: string;
  agencyId: string;
  role: string;
  missingCount: number;
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  // Fetch user profile from backend (replaces direct Prisma calls)
  let dbUser: MeResponse | null = null;
  let shouldRedirectToOnboarding = false;

  try {
    const res = await fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${session?.access_token}`,
        'Content-Type': 'application/json',
      },
      // Revalidate every 30s instead of no-store (avoids blocking every navigation)
      next: { revalidate: 30 },
    });

    if (res.status === 404) {
      shouldRedirectToOnboarding = true;
    } else if (res.ok) {
      dbUser = (await res.json()) as MeResponse;
    }
  } catch (err) {
    // Backend unavailable — degrade gracefully
    console.error('Failed to fetch user profile:', err);
    dbUser = null;
  }

  if (shouldRedirectToOnboarding) {
    redirect('/onboarding');
  }

  return (
    <QueryProvider>
      <div className="flex h-screen bg-slate-50 overflow-hidden">
        <Sidebar missingCount={dbUser?.missingCount ?? 0} />
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <Header
            userEmail={dbUser?.email ?? session?.user?.email ?? undefined}
            userName={dbUser?.name ?? undefined}
          />
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </div>
      </div>
      <Toaster richColors position="top-right" />
    </QueryProvider>
  );
}
