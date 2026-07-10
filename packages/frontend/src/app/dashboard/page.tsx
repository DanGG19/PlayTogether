'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';

import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { IconButton } from '@/components/ui/IconButton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LoadingScreen } from '@/components/LoadingScreen';
import { SpotifyPlayer } from '@/components/player/SpotifyPlayer';
import { RoomsPanel } from '@/components/rooms/RoomsPanel';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useRoom } from '@/hooks/useRoom';
import { useSpotifyPlayer } from '@/hooks/useSpotifyPlayer';
import {
  getTrackEndCoordinator,
  shouldNotifyTrackEnded,
} from '@/lib/room-playback-coordination';
import {
  estimateRoomPositionMs,
  isLocallySynchronized,
} from '@/lib/room-local-playback';
import { shouldApplyRemotePlaybackCommand } from '@/lib/room-remote-command';
import { disconnectRoomSocket } from '@/lib/socket';
import { useAuthStore } from '@/store/authStore';

export default function DashboardPage() {
  const router = useRouter();

  const { user, isReady } = useRequireAuth();
  const player = useSpotifyPlayer();
  const room = useRoom();
  const currentRoom = room.currentRoom;
  const currentRoomId = currentRoom?.id ?? null;
  const isHost = room.isHost;
  const lastPlaybackCommand = room.lastPlaybackCommand;
  const notifyTrackEnded = room.notifyTrackEnded;
  const updatePlaybackPresence =
    room.updatePlaybackPresence;

  const [followRoom, setFollowRoom] = useState(false);
  const [autoFollowRoomPlayback, setAutoFollowRoomPlayback] =
    useState(() =>
      typeof window === 'undefined'
        ? false
        : window.localStorage.getItem(
            'autoFollowRoomPlayback',
          ) === 'true',
    );
  const [showReactionEffects, setShowReactionEffects] =
    useState(() =>
      typeof window === 'undefined'
        ? true
        : window.localStorage.getItem(
            'showReactionEffects',
          ) !== 'false',
    );
  const [localSynchronizationError, setLocalSynchronizationError] =
    useState<string | null>(null);
  const [
    lastAppliedPlaybackVersion,
    setLastAppliedPlaybackVersion,
  ] = useState<number | null>(null);

  const applyingRemoteCommandRef = useRef(false);
  const lastEndedNotificationRef = useRef<string | null>(
    null,
  );
  const previousPlayerRef = useRef({
    trackId: null as string | null,
    paused: true,
    position: 0,
    duration: 0,
  });
  const processedTransitionIdsRef = useRef<Set<string>>(
    new Set(),
  );
  const lastAppliedPlaybackVersionRef = useRef<
    number | null
  >(null);
  const releaseRemoteCommandTimerRef =
    useRef<number | null>(null);
  const autoFollowAttemptKeyRef = useRef<string | null>(null);
  const lastPresencePayloadRef = useRef<string | null>(null);

  const logout = useAuthStore(
    (state) => state.logout,
  );

  function handleLogout(): void {
    player.disconnect();
    disconnectRoomSocket();
    logout();
    router.replace('/login');
  }

  const handleAutoFollowRoomPlaybackChange = useCallback(
    (enabled: boolean): void => {
      setAutoFollowRoomPlayback(enabled);
      window.localStorage.setItem(
        'autoFollowRoomPlayback',
        String(enabled),
      );
    },
    [],
  );

  const handleShowReactionEffectsChange = useCallback(
    (enabled: boolean): void => {
      setShowReactionEffects(enabled);
      window.localStorage.setItem(
        'showReactionEffects',
        String(enabled),
      );
    },
    [],
  );

  useEffect(() => () => {
    if (releaseRemoteCommandTimerRef.current !== null) {
      window.clearTimeout(
        releaseRemoteCommandTimerRef.current,
      );
    }
  }, []);

  const synchronizeWithRoomPlayback = useCallback(
    async (): Promise<void> => {
      if (!currentRoom?.currentTrack) {
        setLocalSynchronizationError(
          'No hay ninguna cancion activa.',
        );
        return;
      }

      if (!player.isReady || !player.deviceId) {
        setLocalSynchronizationError(
          'Activa el reproductor web para escuchar la sala.',
        );
        return;
      }

      const estimatedPositionMs =
        estimateRoomPositionMs(
          currentRoom.position,
          currentRoom.lastUpdated,
          currentRoom.isPlaying,
          currentRoom.currentTrack.durationMs,
        );

      applyingRemoteCommandRef.current = true;
      setLocalSynchronizationError(null);

      if (releaseRemoteCommandTimerRef.current !== null) {
        window.clearTimeout(
          releaseRemoteCommandTimerRef.current,
        );
      }

      try {
        await player.playTrackOnWebDevice(
          currentRoom.currentTrack.uri,
          estimatedPositionMs,
        );
        lastAppliedPlaybackVersionRef.current =
          currentRoom.playbackVersion;
        setLastAppliedPlaybackVersion(
          currentRoom.playbackVersion,
        );
        setFollowRoom(true);
        updatePlaybackPresence(
          true,
          true,
          currentRoom.playbackVersion,
        );
      } catch {
        setLocalSynchronizationError(
          'No se pudo sincronizar tu reproductor.',
        );
      } finally {
        releaseRemoteCommandTimerRef.current =
          window.setTimeout(() => {
            applyingRemoteCommandRef.current = false;
            releaseRemoteCommandTimerRef.current = null;
          }, 2500);
      }
    },
    [currentRoom, player, updatePlaybackPresence],
  );

  useEffect(() => {
    const command = lastPlaybackCommand;

    if (
      !shouldApplyRemotePlaybackCommand(
        command,
        currentRoomId,
        processedTransitionIdsRef.current,
      )
    ) {
      return;
    }

    processedTransitionIdsRef.current.add(
      command.transitionId,
    );
    lastAppliedPlaybackVersionRef.current =
      command.playbackVersion;
    setLastAppliedPlaybackVersion(command.playbackVersion);

    if (processedTransitionIdsRef.current.size > 50) {
      const [oldestTransitionId] =
        processedTransitionIdsRef.current;
      processedTransitionIdsRef.current.delete(
        oldestTransitionId,
      );
    }

    applyingRemoteCommandRef.current = true;

    if (releaseRemoteCommandTimerRef.current !== null) {
      window.clearTimeout(
        releaseRemoteCommandTimerRef.current,
      );
    }

    void (async () => {
      try {
        if (command.action === 'play_track') {
          if (!command.trackUri) {
            return;
          }

          await player.playTrackOnWebDevice(
            command.trackUri,
            command.positionMs,
          );
          setFollowRoom(true);
          updatePlaybackPresence(
            true,
            true,
            command.playbackVersion,
          );
          return;
        }

        if (command.action === 'pause') {
          await player.pause();
          updatePlaybackPresence(
            player.isReady,
            followRoom,
            lastAppliedPlaybackVersion,
          );
          return;
        }

        if (command.action === 'stop') {
          return;
        }

        if (command.action === 'seek') {
          await player.seek(command.positionMs);
        }
      } finally {
        releaseRemoteCommandTimerRef.current =
          window.setTimeout(() => {
            applyingRemoteCommandRef.current = false;
            releaseRemoteCommandTimerRef.current = null;
          }, 2500);
      }
    })();
  }, [
    currentRoomId,
    followRoom,
    lastAppliedPlaybackVersion,
    lastPlaybackCommand,
    player,
    updatePlaybackPresence,
  ]);

  useEffect(() => {
    const activeTrack = currentRoom?.currentTrack;
    const playbackVersion =
      currentRoom?.playbackVersion ?? null;

    if (
      !currentRoom ||
      !activeTrack ||
      applyingRemoteCommandRef.current ||
      playbackVersion === null ||
      !player.isReady ||
      !player.currentTrack ||
      player.currentTrack.id !== activeTrack.spotifyTrackId
    ) {
      previousPlayerRef.current = {
        trackId: player.currentTrack?.id ?? null,
        paused: player.paused,
        position: player.position,
        duration: player.duration,
      };
      return;
    }

    const coordinatorId = getTrackEndCoordinator(
      currentRoom.hostId,
      currentRoom.connectedUserIds,
    );
    const notificationKey = `${currentRoom.id}:${activeTrack.spotifyTrackId}:${playbackVersion}`;

    if (shouldNotifyTrackEnded({
      currentUserId: user?.id ?? null,
      coordinatorId,
      activeTrackId: activeTrack.spotifyTrackId,
      localTrackId: player.currentTrack.id,
      previous: previousPlayerRef.current,
      current: {
        trackId: player.currentTrack.id,
        paused: player.paused,
        position: player.position,
        duration: player.duration,
      },
      notificationKey,
      lastNotificationKey:
        lastEndedNotificationRef.current,
    })) {
      lastEndedNotificationRef.current = notificationKey;
      notifyTrackEnded(
        activeTrack.spotifyTrackId,
        playbackVersion,
      );
    }

    previousPlayerRef.current = {
      trackId: player.currentTrack.id,
      paused: player.paused,
      position: player.position,
      duration: player.duration,
    };
  }, [
    currentRoom,
    player.currentTrack,
    player.duration,
    player.isReady,
    player.paused,
    player.position,
    notifyTrackEnded,
    user?.id,
  ]);

  useEffect(() => {
    if (!currentRoom?.currentTrack) {
      autoFollowAttemptKeyRef.current = null;
      return;
    }

    if (
      !autoFollowRoomPlayback ||
      !player.isReady ||
      !player.deviceId ||
      followRoom
    ) {
      return;
    }

    const attemptKey = `${currentRoom.id}:${currentRoom.playbackVersion}`;

    if (autoFollowAttemptKeyRef.current === attemptKey) {
      return;
    }

    autoFollowAttemptKeyRef.current = attemptKey;
    void synchronizeWithRoomPlayback();
  }, [
    autoFollowRoomPlayback,
    currentRoom,
    followRoom,
    player.currentTrack?.uri,
    player.deviceId,
    player.isReady,
    player.position,
    synchronizeWithRoomPlayback,
  ]);

  useEffect(() => {
    if (!currentRoom) {
      lastPresencePayloadRef.current = null;
      return;
    }

    const presenceKey = [
      currentRoom.id,
      player.isReady && Boolean(player.deviceId),
      followRoom,
      lastAppliedPlaybackVersion ?? 'none',
    ].join(':');

    if (lastPresencePayloadRef.current === presenceKey) {
      return;
    }

    lastPresencePayloadRef.current = presenceKey;
    updatePlaybackPresence(
      player.isReady && Boolean(player.deviceId),
      followRoom,
      lastAppliedPlaybackVersion,
    );
  }, [
    currentRoom?.id,
    currentRoom,
    followRoom,
    lastAppliedPlaybackVersion,
    player.deviceId,
    player.isReady,
    updatePlaybackPresence,
  ]);

  const locallySynchronized = isLocallySynchronized(
    currentRoom,
    player.currentTrack?.uri ?? null,
    lastAppliedPlaybackVersion,
  );

  const driftMs =
    currentRoom?.currentTrack &&
    player.currentTrack?.uri === currentRoom.currentTrack.uri
      ? Math.abs(
          player.position -
            estimateRoomPositionMs(
              currentRoom.position,
              currentRoom.lastUpdated,
              currentRoom.isPlaying,
              currentRoom.currentTrack.durationMs,
            ),
        )
      : null;

  if (!isReady || !user) {
    return (
      <LoadingScreen message="Cargando tu perfil..." />
    );
  }

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <motion.header
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-col gap-5 border-b border-white/8 pb-8 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gradient-brand">
              Music Room
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              Hola, {user.displayName ?? 'Usuario'}
            </h1>

            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Tu sesion con Spotify esta activa.
            </p>
          </div>

          <IconButton variant="danger" onClick={handleLogout}>
            Cerrar sesion
          </IconButton>
        </motion.header>

        <section className="mt-8 grid gap-4 md:grid-cols-2">
          <AnimatedCard className="p-6" hover delay={0.05}>
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
              Cuenta
            </p>

            <h2 className="mt-2 text-xl font-semibold">
              {user.displayName ?? 'Sin nombre'}
            </h2>

            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              {user.email ?? 'Correo no disponible'}
            </p>
          </AnimatedCard>

          <AnimatedCard className="p-6" hover delay={0.1}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Plan de Spotify
              </p>

              <StatusBadge tone="emerald">
                {user.product ?? 'free'}
              </StatusBadge>
            </div>

            <h2 className="mt-2 text-xl font-semibold capitalize">
              {user.product ?? 'free'}
            </h2>

            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Pais: {user.country ?? 'No disponible'}
            </p>
          </AnimatedCard>
        </section>

        <SpotifyPlayer player={player} />

        <RoomsPanel
          room={room}
          player={player}
          followRoom={followRoom}
          autoFollowRoomPlayback={autoFollowRoomPlayback}
          showReactionEffects={showReactionEffects}
          locallySynchronized={locallySynchronized}
          localSynchronizationError={
            localSynchronizationError
          }
          driftMs={driftMs}
          onFollowRoomChange={setFollowRoom}
          onAutoFollowRoomPlaybackChange={
            handleAutoFollowRoomPlaybackChange
          }
          onShowReactionEffectsChange={
            handleShowReactionEffectsChange
          }
          onJoinPlayback={synchronizeWithRoomPlayback}
        />
      </div>
    </main>
  );
}
