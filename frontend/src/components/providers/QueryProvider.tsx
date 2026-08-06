'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getCarriers, getDashboard, getStatements, getPolicies, getProducers } from '@/lib/api';

function PrefetchManager() {
  const queryClient = useQueryClient();
  useEffect(() => {
    // Prefetch data for routes the user is most likely to visit
    // These run in the background and don't block anything
    queryClient.prefetchQuery({ queryKey: ['carriers', { includeArchived: false }], queryFn: () => getCarriers(false), staleTime: 5 * 60 * 1000 });
    queryClient.prefetchQuery({ queryKey: ['dashboard'], queryFn: getDashboard, staleTime: 2 * 60 * 1000 });
    queryClient.prefetchQuery({ queryKey: ['statements', { page: 1, pageSize: 20 }], queryFn: () => getStatements({ page: 1, pageSize: 20 }), staleTime: 2 * 60 * 1000 });
    queryClient.prefetchQuery({ queryKey: ['policies', { status: 'ACTIVE', page: 1, pageSize: 50 }], queryFn: () => getPolicies({ status: 'ACTIVE', page: 1, pageSize: 50 }), staleTime: 2 * 60 * 1000 });
    queryClient.prefetchQuery({ queryKey: ['producers'], queryFn: getProducers, staleTime: 5 * 60 * 1000 });
  }, [queryClient]);
  return null;
}

export default function QueryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000, // 5 minutes — data stays fresh, no refetch on mount
            gcTime: 30 * 60 * 1000, // 30 minutes — keep unused data in memory longer
            refetchOnWindowFocus: false, // Don't refetch when user switches tabs
            refetchOnReconnect: false, // Don't refetch on network reconnect
            retry: 1, // Only retry once on failure
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <PrefetchManager />
    </QueryClientProvider>
  );
}
