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
    staleTime: 30 * 1000, // 30 seconds
    placeholderData: (prev: any) => prev,
  });
}
