'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getMe,
  getTeam,
  createOnboarding,
  updateProfile,
  inviteTeamMember,
  updateTeamMemberRole,
  removeTeamMember,
} from '@/lib/api';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';

export function useUser() {
  const router = useRouter();
  const pathname = usePathname();

  const query = useQuery({
    queryKey: ['me'],
    queryFn: getMe,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });

  // Handle onboarding redirect on the client
  useEffect(() => {
    // Only redirect to /onboarding if the user doesn't exist in the DB (404)
    const error = query.error as any;
    if (error?.status === 404 && pathname !== '/onboarding') {
      router.push('/onboarding');
    }
  }, [query.error, pathname, router]);

  return query;
}

export function useTeam() {
  return useQuery({
    queryKey: ['team'],
    queryFn: getTeam,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useCreateOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createOnboarding,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['team'] });
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (data) => {
      queryClient.setQueryData(['me'], data);
    },
  });
}

export function useInviteTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: inviteTeamMember,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
    },
  });
}

export function useUpdateTeamMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: 'ADMIN' | 'PRODUCER' | 'VIEWER' }) =>
      updateTeamMemberRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
    },
  });
}

export function useRemoveTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeTeamMember,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
    },
  });
}
