'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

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
    </QueryClientProvider>
  );
}
