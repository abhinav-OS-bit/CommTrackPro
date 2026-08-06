import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Toaster } from '@/components/ui/sonner';
import QueryProvider from '@/components/providers/QueryProvider';
import { TrialBanner } from '@/components/dashboard/TrialBanner';
import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import { getMeServer, getDashboardServer, getCarriersServer } from '@/lib/api-server';
import { WalkthroughOverlay } from '@/components/walkthrough/WalkthroughOverlay';
import { WalkthroughWelcome } from '@/components/walkthrough/WalkthroughWelcome';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect('/?auth=login');
  }


  // Prefetch user data on the server to avoid client-side waterfalls
  const queryClient = new QueryClient();
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: ['me'],
      queryFn: getMeServer,
    }),
    queryClient.prefetchQuery({
      queryKey: ['dashboard'],
      queryFn: getDashboardServer,
    }),
    queryClient.prefetchQuery({
      queryKey: ['carriers', { includeArchived: false }],
      queryFn: getCarriersServer,
    }),
  ]);

  return (
    <QueryProvider>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <div className="flex h-screen bg-slate-50 overflow-hidden">
          <Sidebar />
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {/* Trial banner still gets trialEndsAt from the hydrated query state internally */}
            <TrialBanner /> 
            <Header />
            <main className="flex-1 overflow-auto p-6">{children}</main>
          </div>
        </div>
        <WalkthroughOverlay />
        <WalkthroughWelcome />
        <Toaster richColors position="top-right" />
      </HydrationBoundary>
    </QueryProvider>
  );
}
