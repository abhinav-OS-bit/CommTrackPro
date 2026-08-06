'use client';

import { useQuery } from '@tanstack/react-query';
import { getReport } from '@/lib/api';
import type { ReportFilters } from '@/lib/api';

export function useReport(filters: ReportFilters | null) {
  return useQuery({
    queryKey: ['reports', filters],
    queryFn: () => getReport(filters!),
    enabled: !!filters,
    staleTime: 2 * 60 * 1000, // 2 minutes
    placeholderData: (prev: any) => prev,
  });
}
