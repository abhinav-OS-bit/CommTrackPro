'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getCarriers,
  getCarrier,
  createCarrier,
  updateCarrier,
  archiveCarrier,
  createSchedule,
  deleteSchedule,
} from '@/lib/api';
import type { CarrierCreateData, ScheduleCreateData } from '@/lib/api';

export function useCarriers(includeArchived = false) {
  return useQuery({
    queryKey: ['carriers', { includeArchived }],
    queryFn: () => getCarriers(includeArchived),
    staleTime: 5 * 60 * 1000, // 5 minutes — carriers change infrequently
    placeholderData: (prev: any) => prev,
  });
}

export function useCarrier(id: string) {
  return useQuery({
    queryKey: ['carriers', id],
    queryFn: () => getCarrier(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev: any) => prev,
  });
}

export function useCreateCarrier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CarrierCreateData) => createCarrier(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['carriers'] });
    },
  });
}

export function useUpdateCarrier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CarrierCreateData> }) =>
      updateCarrier(id, data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['carriers'] });
      queryClient.invalidateQueries({ queryKey: ['carriers', vars.id] });
    },
  });
}

export function useArchiveCarrier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => archiveCarrier(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['carriers'] });
    },
  });
}

export function useCreateSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ carrierId, data }: { carrierId: string; data: ScheduleCreateData }) =>
      createSchedule(carrierId, data),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['carriers', vars.carrierId] });
      queryClient.invalidateQueries({ queryKey: ['carriers'] });
    },
  });
}

export function useDeleteSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ carrierId, scheduleId }: { carrierId: string; scheduleId: string }) =>
      deleteSchedule(carrierId, scheduleId),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['carriers', vars.carrierId] });
      queryClient.invalidateQueries({ queryKey: ['carriers'] });
    },
  });
}
