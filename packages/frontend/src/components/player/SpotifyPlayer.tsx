'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { IconButton } from '@/components/ui/IconButton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { SpotifyPlayerController } from '@/hooks/useSpotifyPlayer';
import { clampPositionMs } from '@/lib/spotify-player-controls';
import { notify } from '@/lib/notify';

function formatTime(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

interface SpotifyPlayerProps {
  player: SpotifyPlayerController;
}

export function SpotifyPlayer({
  player,
}: Readonly<SpotifyPlayerProps>) {
  const [dragPosition, setDragPosition] = useState<
    number | null
  >(null);

  const lastNotifiedErrorRef = useRef<string | null>(null);

  useEffect(() => {
    if (!player.error) {
      return;
    }

    if (lastNotifiedErrorRef.current === player.error) {
      return;
    }

    lastNotifiedErrorRef.current = player.error;

    const looksLikeDeviceIssue = /dispositivo|device/i.test(
      player.error,
    );

    if (looksLikeDeviceIssue) {
      notify.deviceUnavailable();
    } else {
      notify.playerError(player.error);
    }
  }, [player.error]);

  const displayedPosition = clampPositionMs(
    dragPosition ?? player.position,
    Math.max(player.duration, 1),
  );

  const progressPercent = useMemo(() => {
    if (player.duration <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(
        0,
        (displayedPosition / player.duration) * 100,
      ),
    );
  }, [displayedPosition, player.duration]);

  const canUseControls =
    player.isReady && Boolean(player.deviceId);

  function commitSeek(): void {
    if (dragPosition === null) {
      return;
    }

    const targetPosition = clampPositionMs(
      dragPosition,
      player.duration,
    );

    setDragPosition(null);
    void player.seek(targetPosition);
  }

  return (
    <AnimatedCard
      as="section"
      className="mt-8 p-6"
      hover
    >
      <div
        className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"
        aria-label="Reproductor de Spotify"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-emerald)]">
            Reproductor web
          </p>

          <h2 className="mt-1 text-xl font-semibold">
            Music Room Web Player
          </h2>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Requiere una cuenta compatible con Spotify
            Premium.
          </p>
        </div>

        <IconButton
          variant="solid"
          onClick={() => {
            void player.activatePlayer();
          }}
          disabled={player.isActivating}
        >
          {player.isActivating
            ? 'Activando...'
            : player.isReady
              ? 'Reactivar reproductor'
              : 'Activar reproductor'}
        </IconButton>
      </div>

      <AnimatePresence>
        {player.error && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-5 rounded-xl border border-[var(--accent-rose)]/30 bg-[var(--accent-rose)]/10 p-3 text-sm text-[var(--accent-rose)]"
            role="alert"
          >
            {player.error}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-6 grid gap-6 md:grid-cols-[128px_1fr]">
        <div className="relative mx-auto h-[128px] w-[128px] md:mx-0">
          {!player.paused && (
            <div
              aria-hidden="true"
              className="vinyl-ring animate-spin-slow"
            />
          )}

          <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[var(--surface-2)]">
            {player.currentTrack?.imageUrl ? (
              <motion.div
                aria-hidden="true"
                animate={{
                  scale: player.paused ? 1 : 1.02,
                }}
                transition={{ duration: 0.4 }}
                className="h-full w-full bg-cover bg-center"
                style={{
                  backgroundImage: `url("${player.currentTrack.imageUrl}")`,
                }}
              />
            ) : (
              <span className="text-sm text-[var(--text-muted)]">
                Sin portada
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={player.paused ? 'neutral' : 'emerald'}
              dot
            >
              {player.paused ? 'Pausado' : 'Reproduciendo'}
            </StatusBadge>

            <StatusBadge tone="outline">
              {player.deviceId
                ? `Dispositivo listo`
                : 'Dispositivo no creado'}
            </StatusBadge>
          </div>

          <h3 className="mt-3 truncate text-2xl font-semibold">
            {player.currentTrack?.name ??
              'Sin cancion activa'}
          </h3>

          <p className="mt-1 truncate text-sm text-[var(--text-secondary)]">
            {player.currentTrack?.artists.join(', ') ??
              'Activa el reproductor y reproduce desde Spotify.'}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <IconButton
              variant="outline"
              onClick={() => {
                void player.previousTrack();
              }}
              disabled={!canUseControls}
            >
              Anterior
            </IconButton>

            <IconButton
              variant="solid"
              className="!bg-white !text-black"
              onClick={() => {
                void player.togglePlay();
              }}
              disabled={!canUseControls}
            >
              {player.paused ? 'Reproducir' : 'Pausar'}
            </IconButton>

            <IconButton
              variant="outline"
              onClick={() => {
                void player.nextTrack();
              }}
              disabled={!canUseControls}
            >
              Siguiente
            </IconButton>
          </div>

          <div className="mt-5">
            <label
              htmlFor="spotify-progress"
              className="sr-only"
            >
              Progreso
            </label>

            <input
              id="spotify-progress"
              type="range"
              min={0}
              max={Math.max(player.duration, 1)}
              value={clampPositionMs(
                displayedPosition,
                Math.max(player.duration, 1),
              )}
              onPointerDown={() => {
                setDragPosition(player.position);
              }}
              onChange={(event) => {
                setDragPosition(
                  clampPositionMs(
                    Number(event.target.value),
                    player.duration,
                  ),
                );
              }}
              onPointerUp={commitSeek}
              onKeyUp={(event) => {
                if (
                  event.key === 'Enter' ||
                  event.key === ' '
                ) {
                  commitSeek();
                }
              }}
              onBlur={() => {
                commitSeek();
              }}
              disabled={!canUseControls || !player.duration}
              className="w-full accent-[var(--accent-emerald)]"
            />

            <div className="mt-1 flex justify-between text-xs text-[var(--text-muted)]">
              <span>{formatTime(displayedPosition)}</span>
              <span>{progressPercent.toFixed(0)}%</span>
              <span>{formatTime(player.duration)}</span>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <label
              htmlFor="spotify-volume"
              className="text-sm text-[var(--text-secondary)]"
            >
              Volumen
            </label>

            <input
              id="spotify-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(player.volume * 100)}
              onChange={(event) => {
                void player.setVolume(
                  Number(event.target.value),
                );
              }}
              disabled={!canUseControls}
              className="w-44 accent-[var(--accent-emerald)]"
            />
          </div>
        </div>
      </div>
    </AnimatedCard>
  );
}
