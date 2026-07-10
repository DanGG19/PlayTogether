'use client';

import { AnimatePresence, motion } from 'framer-motion';

import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { TrackCard } from '@/components/rooms/TrackCard';
import type { RoomTrack } from '@/types/room';

interface PlaylistPanelProps {
  playlist: RoomTrack[];
  onAddTrackToQueue: (trackId: string) => void;
  onAddAllToQueue: () => void;
  onRemove: (trackId: string) => void;
}

export function PlaylistPanel({
  playlist,
  onAddTrackToQueue,
  onAddAllToQueue,
  onRemove,
}: Readonly<PlaylistPanelProps>) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--text-secondary)]">
          Playlist de la sala · {playlist.length} canciones
        </p>

        <IconButton
          variant="ghost"
          onClick={onAddAllToQueue}
          disabled={playlist.length === 0}
        >
          Agregar todas a cola
        </IconButton>
      </div>

      {playlist.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="La playlist aun no tiene canciones"
            description="Agrega canciones para guardarlas y reproducirlas cuando quieras."
          />
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <AnimatePresence initial={false}>
            {playlist.map((track) => (
              <motion.div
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
                  label="Playlist"
                  accent="violet"
                />

                <div className="flex shrink-0 flex-col items-end gap-1 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => onAddTrackToQueue(track.id)}
                    className="text-[var(--accent-emerald)] transition hover:brightness-110"
                  >
                    A cola
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(track.id)}
                    className="text-[var(--accent-rose)] transition hover:brightness-110"
                  >
                    Quitar
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
