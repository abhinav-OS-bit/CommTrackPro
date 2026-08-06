'use client';

import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getMissingPayments,
  updateMissingPayment,
  type MissingPaymentFilters,
} from '@/lib/api';

export function useMissingPayments(filters?: MissingPaymentFilters) {
  return useQuery({
    queryKey: ['missing-payments', filters],
    queryFn: () => getMissingPayments(filters),
    staleTime: 2 * 60 * 1000, // 2 minutes
    placeholderData: (prev: any) => prev,
  });
}

export function useUpdateMissingPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; status?: string; notes?: string }) =>
      updateMissingPayment(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['missing-payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update missing payment');
    },
  });
}
