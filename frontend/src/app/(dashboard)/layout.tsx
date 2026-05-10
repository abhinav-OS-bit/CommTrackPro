import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Toaster } from '@/components/ui/sonner';
import QueryProvider from '@/components/providers/QueryProvider';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface MeResponse {
  name: string;
  email: string;
  agencyId: string;
  role: string;
  missingCount: number;
  onboardingCompleted: boolean;
  planTier: string;
  trialEndsAt: string | null;
  upcomingRenewals7d: number;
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

  // Trial countdown
  let trialDaysLeft: number | null = null;
  if (dbUser?.planTier === 'TRIAL' && dbUser.trialEndsAt) {
    const diff = new Date(dbUser.trialEndsAt).getTime() - Date.now();
    trialDaysLeft = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  return (
    <QueryProvider>
      <div className="flex h-screen bg-slate-50 overflow-hidden">
        <Sidebar missingCount={dbUser?.missingCount ?? 0} />
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          {/* Trial countdown banner */}
          {trialDaysLeft !== null && trialDaysLeft <= 5 && (
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm text-center py-2 px-4 flex items-center justify-center gap-2">
              <span>
                {trialDaysLeft === 0
                  ? '⚠️ Your trial has expired.'
                  : `⏳ ${trialDaysLeft} day${trialDaysLeft !== 1 ? 's' : ''} left in your trial.`}
              </span>
              <Link
                href="/settings"
                className="underline font-semibold hover:text-white/90"
              >
                Upgrade →
              </Link>
            </div>
          )}
          <Header
            userEmail={dbUser?.email ?? session?.user?.email ?? undefined}
            userName={dbUser?.name ?? undefined}
            upcomingRenewals={dbUser?.upcomingRenewals7d ?? 0}
          />
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </div>
      </div>
      <Toaster richColors position="top-right" />
    </QueryProvider>
  );
}
