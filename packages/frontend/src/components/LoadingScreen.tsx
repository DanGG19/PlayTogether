interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({
  message = 'Cargando...',
}: Readonly<LoadingScreenProps>) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-950 text-zinc-100"
      role="status"
      aria-live="polite"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-zinc-700 border-t-green-500" />

      <p className="text-sm text-zinc-400">
        {message}
      </p>
    </div>
  );
}