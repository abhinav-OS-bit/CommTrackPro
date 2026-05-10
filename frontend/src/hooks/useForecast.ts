'use client';

import { useQuery } from '@tanstack/react-query';
import { getForecast } from '@/lib/api';

export function useForecast() {
  return useQuery({
    queryKey: ['forecast'],
    queryFn: getForecast,
    refetchInterval: 10 * 60 * 1000, // refetch every 10 minutes
    staleTime: 5 * 60 * 1000,
  });
}
