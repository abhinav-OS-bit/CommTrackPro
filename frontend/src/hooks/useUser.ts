'use client';

import { useQuery } from '@tanstack/react-query';
import { getMe } from '@/lib/api';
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
