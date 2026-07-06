'use client';

import { useRouter } from 'next/navigation';

import { LoadingScreen } from '@/components/LoadingScreen';
import { RoomsPanel } from '@/components/rooms/RoomsPanel';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useAuthStore } from '@/store/authStore';

export default function DashboardPage() {
  const router = useRouter();

  const { user, isReady } = useRequireAuth();

  const logout = useAuthStore(
    (state) => state.logout,
  );

  function handleLogout(): void {
    logout();
    router.replace('/login');
  }

  if (!isReady || !user) {
    return (
      <LoadingScreen message="Cargando tu perfil..." />
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-6 py-10 text-zinc-100">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-col gap-5 border-b border-zinc-800 pb-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-green-400">
              Music Room
            </p>

            <h1 className="mt-1 text-3xl font-bold">
              Hola, {user.displayName ?? 'Usuario'}
            </h1>

            <p className="mt-2 text-sm text-zinc-400">
              Tu sesión con Spotify está activa.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-full border border-zinc-700 px-5 py-2 text-sm font-medium transition hover:border-red-400 hover:bg-red-500/10 hover:text-red-300"
          >
            Cerrar sesión
          </button>
        </header>

        <section className="mt-8 grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <p className="text-sm text-zinc-500">
              Cuenta
            </p>

            <h2 className="mt-2 text-xl font-semibold">
              {user.displayName ?? 'Sin nombre'}
            </h2>

            <p className="mt-2 text-sm text-zinc-400">
              {user.email ?? 'Correo no disponible'}
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <p className="text-sm text-zinc-500">
              Plan de Spotify
            </p>

            <h2 className="mt-2 text-xl font-semibold capitalize text-green-400">
              {user.product ?? 'free'}
            </h2>

            <p className="mt-2 text-sm text-zinc-400">
              País: {user.country ?? 'No disponible'}
            </p>
          </article>
        </section>

        <RoomsPanel />
      </div>
    </main>
  );
}