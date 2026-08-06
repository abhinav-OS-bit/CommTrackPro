'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getPolicies,
  getPolicy,
  createPolicy,
  updatePolicy,
  deletePolicy,
} from '@/lib/api';
import type { PolicyCreateData } from '@/lib/api';

export function usePolicies(params?: {
  carrierId?: string;
  status?: string;
  search?: string;
  renewingIn?: number;
  page?: number;
  pageSize?: number;
}) {
  return useQuery({
    queryKey: ['policies', params],
    queryFn: () => getPolicies(params),
    staleTime: 2 * 60 * 1000, // 2 minutes
    placeholderData: (prev: any) => prev,
  });
}

export function usePolicy(id: string) {
  return useQuery({
    queryKey: ['policies', id],
    queryFn: () => getPolicy(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev: any) => prev,
  });
}

export function useCreatePolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: PolicyCreateData) => createPolicy(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['policies'] });
    },
  });
}

export function useUpdatePolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<PolicyCreateData> }) =>
      updatePolicy(id, data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['policies'] });
      queryClient.invalidateQueries({ queryKey: ['policies', vars.id] });
    },
  });
}

export function useDeletePolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePolicy(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['policies'] });
    },
  });
}
