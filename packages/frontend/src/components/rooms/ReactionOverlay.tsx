'use client';

import { AnimatePresence, motion } from 'framer-motion';

import type { ReactionBurst } from '@/types/room';

interface ReactionOverlayProps {
  bursts: ReactionBurst[];
  enabled: boolean;
  onDone: (burstId: string) => void;
}

export function ReactionOverlay({
  bursts,
  enabled,
  onDone,
}: Readonly<ReactionOverlayProps>) {
  if (!enabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 h-72 overflow-hidden"
    >
      <AnimatePresence>
        {bursts.map((burst) => (
          <motion.span
            key={burst.id}
            initial={{ opacity: 0, y: 0, scale: 0.7 }}
            animate={{ opacity: [0, 1, 1, 0], y: -260, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.4, ease: 'easeOut' }}
            className="absolute bottom-0 text-4xl"
            style={{ left: `${burst.xPercent}%` }}
            onAnimationComplete={() => onDone(burst.id)}
            title={burst.displayName}
          >
            {burst.reaction}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
