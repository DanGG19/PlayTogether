'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { useAuthStore } from '@/store/authStore';

export default function LoginPage() {
  const router = useRouter();

  const token = useAuthStore((state) => state.token);
  const isLoading = useAuthStore(
    (state) => state.isLoading,
  );
  const isHydrated = useAuthStore(
    (state) => state.isHydrated,
  );
  const error = useAuthStore((state) => state.error);
  const loginWithSpotify = useAuthStore(
    (state) => state.loginWithSpotify,
  );
  const clearError = useAuthStore(
    (state) => state.clearError,
  );

  useEffect(() => {
    if (isHydrated && token) {
      router.replace('/dashboard');
    }
  }, [isHydrated, router, token]);

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-8 shadow-2xl backdrop-blur">
      <header className="mb-8 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-500 text-2xl font-black text-zinc-950">
          M
        </div>

        <h1 className="text-3xl font-bold tracking-tight">
          Music Room
        </h1>

        <p className="mt-3 text-sm leading-6 text-zinc-400">
          Inicia sesión con Spotify para escuchar y
          compartir música con tus amigos.
        </p>
      </header>

      {error && (
        <div
          className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
          role="alert"
        >
          <div className="flex items-start justify-between gap-3">
            <span>{error}</span>

            <button
              type="button"
              onClick={clearError}
              className="text-red-200 hover:text-white"
              aria-label="Cerrar mensaje"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={loginWithSpotify}
        disabled={isLoading || !isHydrated}
        className="flex w-full items-center justify-center rounded-full bg-green-500 px-6 py-3 font-semibold text-zinc-950 transition hover:bg-green-400 focus:outline-none focus:ring-2 focus:ring-green-400 focus:ring-offset-2 focus:ring-offset-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading
          ? 'Conectando con Spotify...'
          : 'Continuar con Spotify'}
      </button>

      <p className="mt-6 text-center text-xs text-zinc-500">
        Tu cuenta de Spotify se utilizará para identificar
        tu perfil.
      </p>
    </section>
  );
}