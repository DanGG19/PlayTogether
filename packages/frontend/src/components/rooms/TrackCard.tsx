'use client';

import { motion } from 'framer-motion';

import {
  formatTrackDuration,
  getTrackArtworkLabel,
} from '@/lib/room-display';
import type { RoomTrack } from '@/types/room';

interface TrackCardProps {
  track: RoomTrack;
  label: string;
  accent?: 'emerald' | 'violet';
}

export function TrackCard({
  track,
  label,
  accent = 'emerald',
}: Readonly<TrackCardProps>) {
  const accentClass =
    accent === 'emerald'
      ? 'text-[var(--accent-emerald)]'
      : 'text-[var(--accent-violet)]';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-3 transition hover:border-white/15"
    >
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[var(--surface-2)]">
        {track.imageUrl ? (
          <div
            aria-hidden="true"
            role="img"
            aria-label={getTrackArtworkLabel(track.imageUrl)}
            className="h-full w-full bg-cover bg-center"
            style={{
              backgroundImage: `url("${track.imageUrl}")`,
            }}
          />
        ) : (
          <span className="text-[10px] text-[var(--text-muted)]">
            Sin portada
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={`text-[11px] font-semibold uppercase tracking-wide ${accentClass}`}
        >
          {label}
        </p>
        <h4 className="truncate text-sm font-semibold text-[var(--text-primary)]">
          {track.name}
        </h4>
        <p className="truncate text-xs text-[var(--text-secondary)]">
          {track.artists.join(', ')}
        </p>
        <p className="truncate text-xs text-[var(--text-muted)]">
          {track.albumName} ·{' '}
          {formatTrackDuration(track.durationMs)} · agregado por{' '}
          {track.addedByDisplayName}
        </p>
      </div>
    </motion.article>
  );
}
