'use client';

import {
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import {
  useRouter,
  useSearchParams,
} from 'next/navigation';

import { LoadingScreen } from '@/components/LoadingScreen';
import {
  exchangeAuthCode,
  getErrorMessage,
} from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const processedRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<
    string | null
  >(null);

  const completeSpotifyLogin = useAuthStore(
    (state) => state.completeSpotifyLogin,
  );

  const code = searchParams.get('code');
  const spotifyError = searchParams.get('error');

  useEffect(() => {
    if (processedRef.current) {
      return;
    }

    processedRef.current = true;

    if (spotifyError) {
      queueMicrotask(() => {
        setErrorMessage(
          `Spotify rechazo la autorizacion: ${spotifyError}`,
        );
      });
      return;
    }

    if (!code) {
      queueMicrotask(() => {
        setErrorMessage(
          'No se recibio el codigo temporal de autenticacion.',
        );
      });
      return;
    }

    void exchangeAuthCode(code)
      .then(({ accessToken }) =>
        completeSpotifyLogin(accessToken),
      )
      .then(() => {
        router.replace('/dashboard');
      })
      .catch((error: unknown) => {
        setErrorMessage(getErrorMessage(error));
      });
  }, [
    code,
    completeSpotifyLogin,
    router,
    spotifyError,
  ]);

  if (errorMessage) {
    return (
      <section className="rounded-3xl border border-red-500/20 bg-zinc-900 p-8 text-center shadow-2xl">
        <h1 className="text-xl font-semibold">
          Error de autenticacion
        </h1>

        <p className="mt-3 text-sm text-zinc-400">
          {errorMessage}
        </p>

        <Link
          href="/login"
          className="mt-6 inline-flex rounded-full bg-green-500 px-6 py-3 font-semibold text-zinc-950 transition hover:bg-green-400"
        >
          Volver al inicio
        </Link>
      </section>
    );
  }

  return (
    <LoadingScreen message="Autenticando con Spotify..." />
  );
}

export default function CallbackPage() {
  return (
    <Suspense
      fallback={
        <LoadingScreen message="Procesando autenticacion..." />
      }
    >
      <CallbackContent />
    </Suspense>
  );
}
