'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { LoadingScreen } from '@/components/LoadingScreen';
import { useAuthStore } from '@/store/authStore';

export default function HomePage() {
  const router = useRouter();

  const token = useAuthStore((state) => state.token);
  const isHydrated = useAuthStore(
    (state) => state.isHydrated,
  );

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    router.replace(token ? '/dashboard' : '/login');
  }, [isHydrated, router, token]);

  return (
    <LoadingScreen message="Preparando Music Room..." />
  );
}