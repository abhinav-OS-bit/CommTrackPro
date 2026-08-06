'use client';

import { useQuery } from '@tanstack/react-query';
import {
  getTransactions,
  type TransactionFilters,
} from '@/lib/api';

export function useTransactions(filters?: TransactionFilters) {
  return useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => getTransactions(filters),
    staleTime: 2 * 60 * 1000, // 2 minutes
    placeholderData: (prev: any) => prev,
  });
}
