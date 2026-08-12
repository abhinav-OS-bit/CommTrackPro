'use client';

import { useQuery } from '@tanstack/react-query';
import { getDashboard } from '@/lib/api';

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: getDashboard,
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 5 * 60 * 1000, // refetch every 5 minutes
    placeholderData: (prev: any) => prev,
  });
}
