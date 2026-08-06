'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getProducers,
  getProducer,
  createProducer,
  updateProducer,
  deleteProducer,
  createSplitRule,
  deleteSplitRule,
  getProducerStatement,
} from '@/lib/api';
import type { ProducerCreateData, SplitRuleCreateData } from '@/lib/api';

export function useProducers() {
  return useQuery({
    queryKey: ['producers'],
    queryFn: () => getProducers(),
    staleTime: 5 * 60 * 1000, // 5 minutes — producers change rarely
    placeholderData: (prev: any) => prev,
  });
}

export function useProducer(id: string) {
  return useQuery({
    queryKey: ['producers', id],
    queryFn: () => getProducer(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateProducer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: ProducerCreateData) => createProducer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
    },
  });
}

export function useUpdateProducer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<ProducerCreateData> & { isActive?: boolean };
    }) => updateProducer(id, data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
      queryClient.invalidateQueries({ queryKey: ['producers', vars.id] });
    },
  });
}

export function useDeleteProducer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProducer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['producers'] });
    },
  });
}

export function useCreateSplitRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      producerId,
      data,
    }: {
      producerId: string;
      data: SplitRuleCreateData;
    }) => createSplitRule(producerId, data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: ['producers', vars.producerId],
      });
    },
  });
}

export function useDeleteSplitRule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      producerId,
      ruleId,
    }: {
      producerId: string;
      ruleId: string;
    }) => deleteSplitRule(producerId, ruleId),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({
        queryKey: ['producers', vars.producerId],
      });
    },
  });
}

export function useProducerStatement(producerId: string, period: string) {
  return useQuery({
    queryKey: ['producer-statement', producerId, period],
    queryFn: () => getProducerStatement(producerId, period),
    enabled: !!producerId && !!period,
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev: any) => prev,
  });
}
