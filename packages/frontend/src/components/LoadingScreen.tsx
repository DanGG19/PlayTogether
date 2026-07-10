'use client';

import { motion } from 'framer-motion';

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({
  message = 'Cargando...',
}: Readonly<LoadingScreenProps>) {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[var(--surface-0)] text-[var(--text-primary)]"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <div
          aria-hidden="true"
          className="vinyl-ring animate-spin-slow"
        />
        <motion.div
          aria-hidden="true"
          animate={{ rotate: 360 }}
          transition={{
            duration: 2.4,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="relative h-12 w-12 rounded-full border-2 border-[var(--border-strong)] bg-[var(--surface-2)]"
        >
          <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--surface-0)]" />
        </motion.div>
      </div>

      <p className="text-sm text-[var(--text-secondary)]">
        {message}
      </p>
    </div>
  );
}
