'use client';

import { AnimatePresence, motion } from 'framer-motion';

import { EmptyState } from '@/components/ui/EmptyState';
import { TrackCard } from '@/components/rooms/TrackCard';
import { getQueuePositionLabel } from '@/lib/room-display';
import type { RoomTrack } from '@/types/room';

interface QueueListProps {
  queue: RoomTrack[];
  onRemove: (index: number) => void;
}

export function QueueList({
  queue,
  onRemove,
}: Readonly<QueueListProps>) {
  if (queue.length === 0) {
    return (
      <EmptyState
        title="No hay canciones en cola"
        description="Agrega una cancion de Spotify para empezar."
      />
    );
  }

  return (
    <ol className="space-y-2">
      <AnimatePresence initial={false}>
        {queue.map((track, index) => (
          <motion.li
            layout
            key={track.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-between gap-3"
          >
            <TrackCard
              track={track}
              label={getQueuePositionLabel(index)}
            />

            <button
              type="button"
              onClick={() => onRemove(index)}
              className="text-xs font-medium text-[var(--accent-rose)] transition hover:brightness-110"
            >
              Quitar
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}
