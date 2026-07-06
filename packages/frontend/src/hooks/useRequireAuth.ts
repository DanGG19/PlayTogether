'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { useAuthStore } from '@/store/authStore';

export function useRequireAuth() {
  const router = useRouter();

  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore(
    (state) => state.isLoading,
  );
  const isHydrated = useAuthStore(
    (state) => state.isHydrated,
  );
  const fetchUser = useAuthStore(
    (state) => state.fetchUser,
  );

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!token) {
      router.replace('/login');
      return;
    }

    if (!user && !isLoading) {
      void fetchUser().catch(() => {
        router.replace('/login');
      });
    }
  }, [
    fetchUser,
    isHydrated,
    isLoading,
    router,
    token,
    user,
  ]);

  return {
    user,
    isReady:
      isHydrated &&
      Boolean(token) &&
      Boolean(user) &&
      !isLoading,
  };
}