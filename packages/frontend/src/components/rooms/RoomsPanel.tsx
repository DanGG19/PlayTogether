'use client';

import { type FormEvent, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import type { SpotifyPlayerController } from '@/hooks/useSpotifyPlayer';
import type { RoomController } from '@/hooks/useRoom';
import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { IconButton } from '@/components/ui/IconButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ChatPanel } from '@/components/rooms/ChatPanel';
import { ParticipantsList } from '@/components/rooms/ParticipantsList';
import { PlaylistPanel } from '@/components/rooms/PlaylistPanel';
import { QueueList } from '@/components/rooms/QueueList';
import { ReactionOverlay } from '@/components/rooms/ReactionOverlay';
import { RoomBrowser } from '@/components/rooms/RoomBrowser';
import { TrackCard } from '@/components/rooms/TrackCard';
import type { AllowedReaction } from '@/types/room';

interface RoomsPanelProps {
  room: RoomController;
  player: SpotifyPlayerController;
  followRoom: boolean;
  autoFollowRoomPlayback: boolean;
  showReactionEffects: boolean;
  locallySynchronized: boolean;
  localSynchronizationError: string | null;
  driftMs: number | null;
  onFollowRoomChange: (enabled: boolean) => void;
  onAutoFollowRoomPlaybackChange: (enabled: boolean) => void;
  onShowReactionEffectsChange: (enabled: boolean) => void;
  onJoinPlayback: () => void;
}

const reactionOptions: {
  reaction: AllowedReaction;
  label: string;
}[] = [
  { reaction: '❤️', label: 'Reaccionar con corazon' },
  { reaction: '🔥', label: 'Reaccionar con fuego' },
  { reaction: '🏳️‍🌈', label: 'Reaccionar con bandera' },
  { reaction: '😂', label: 'Reaccionar con risa' },
  { reaction: '😮', label: 'Reaccionar con sorpresa' },
  { reaction: '👎', label: 'Reaccionar con no me gusta' },
];

export function RoomsPanel({
  room,
  player,
  followRoom,
  autoFollowRoomPlayback,
  showReactionEffects,
  locallySynchronized,
  localSynchronizationError,
  driftMs,
  onFollowRoomChange,
  onAutoFollowRoomPlaybackChange,
  onShowReactionEffectsChange,
  onJoinPlayback,
}: Readonly<RoomsPanelProps>) {
  const [trackUri, setTrackUri] = useState('');
  const [playlistTrack, setPlaylistTrack] = useState('');

  const {
    currentRoom,
    rooms,
    myRooms,
    isConnected,
    chatMessages,
    reactionBursts,
    userId,
    isHost,
    createRoom,
    joinRoom,
    enterRoom,
    leaveRoom,
    abandonRoom,
    archiveRoom,
    addToQueue,
    removeFromQueue,
    clearQueue,
    addToPlaylist,
    removeFromPlaylist,
    addPlaylistTrackToQueue,
    addPlaylistToQueue,
    sendPlaybackCommand,
    setControlMode,
    setSkipMode,
    toggleSkipVote,
    sendChatMessage,
    setReaction,
    dismissReactionBurst,
  } = room;

  const canControlRoom =
    currentRoom?.controlMode === 'everyone' || isHost;
  const skipVote = currentRoom?.skipVote;
  const userVotedToSkip = Boolean(
    userId && skipVote?.votes.includes(userId),
  );
  const selectedReaction =
    userId && currentRoom
      ? currentRoom.reactionState.reactionsByUser[userId]
      : null;

  const hostName =
    currentRoom?.memberProfiles.find(
      (member) => member.userId === currentRoom.hostId,
    )?.displayName ?? 'Usuario de Spotify';

  function handleAddToQueue(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault();
    addToQueue(trackUri);
    setTrackUri('');
  }

  function handleAddToPlaylist(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault();
    addToPlaylist(playlistTrack);
    setPlaylistTrack('');
  }

  return (
    <AnimatedCard as="section" className="mt-8 p-6">
      <ReactionOverlay
        bursts={reactionBursts}
        enabled={showReactionEffects}
        onDone={dismissReactionBurst}
      />

      <SectionHeader
        eyebrow="Salas de musica"
        title={
          currentRoom
            ? currentRoom.name
            : 'Crea una sala o unete a una existente'
        }
        description={
          currentRoom
            ? `Codigo ${currentRoom.roomCode} · Host ${hostName}`
            : undefined
        }
        action={
          <StatusBadge
            tone={isConnected ? 'emerald' : 'rose'}
            dot
          >
            {isConnected ? 'Conectado' : 'Desconectado'}
          </StatusBadge>
        }
      />

      <AnimatePresence mode="wait">
        {!currentRoom ? (
          <motion.div
            key="browser"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <RoomBrowser
              rooms={rooms}
              myRooms={myRooms}
              userId={userId}
              isConnected={isConnected}
              onCreateRoom={createRoom}
              onJoinRoom={joinRoom}
              onEnterRoom={enterRoom}
              onAbandonRoom={abandonRoom}
            />
          </motion.div>
        ) : (
          <motion.div
            key="active-room"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="mt-6 space-y-6"
          >
            <div className="rounded-xl border border-[var(--accent-emerald)]/20 bg-[var(--accent-emerald)]/5 p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    tone={isHost ? 'violet' : 'neutral'}
                  >
                    {isHost ? 'Host' : 'Participante'}
                  </StatusBadge>
                  <StatusBadge tone="outline">
                    Control:{' '}
                    {currentRoom.controlMode === 'everyone'
                      ? 'todos'
                      : 'solo host'}
                  </StatusBadge>
                  <StatusBadge tone="outline">
                    Skip:{' '}
                    {currentRoom.skipMode === 'vote'
                      ? 'votacion'
                      : 'directo'}
                  </StatusBadge>
                </div>

                <div className="flex flex-wrap gap-2">
                  {isHost && (
                    <>
                      <IconButton
                        variant="ghost"
                        onClick={() =>
                          setControlMode(
                            currentRoom.controlMode ===
                              'everyone'
                              ? 'host_only'
                              : 'everyone',
                          )
                        }
                      >
                        Cambiar control
                      </IconButton>

                      <IconButton
                        variant="ghost"
                        onClick={() =>
                          setSkipMode(
                            currentRoom.skipMode === 'vote'
                              ? 'direct'
                              : 'vote',
                          )
                        }
                      >
                        Cambiar skip
                      </IconButton>

                      <IconButton
                        variant="ghost"
                        onClick={archiveRoom}
                      >
                        Archivar
                      </IconButton>
                    </>
                  )}

                  <IconButton
                    variant="danger"
                    onClick={leaveRoom}
                  >
                    Salir de la sala
                  </IconButton>
                </div>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <ParticipantsList room={currentRoom} />

                <div className="rounded-xl border border-white/8 bg-white/[0.03] p-4">
                  <p className="text-sm text-[var(--text-secondary)]">
                    Reproduccion
                  </p>

                  <p className="mt-2 text-sm text-[var(--text-primary)]">
                    {currentRoom.currentTrack?.name ??
                      'Sin cancion activa'}
                  </p>

                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {currentRoom.isPlaying
                      ? 'Reproduciendo'
                      : 'Pausado'}{' '}
                    desde {currentRoom.position} ms
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleAddToQueue}
                className="mt-5 flex flex-col gap-3 sm:flex-row"
              >
                <input
                  value={trackUri}
                  onChange={(event) =>
                    setTrackUri(event.target.value)
                  }
                  placeholder="spotify:track:..."
                  className="flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none transition focus:border-[var(--accent-emerald)]"
                />

                <IconButton variant="outline" type="submit">
                  Agregar a cola
                </IconButton>
              </form>

              <div className="mt-5 flex flex-wrap gap-2">
                {!player.isReady && (
                  <IconButton
                    variant="outline"
                    onClick={player.activatePlayer}
                  >
                    Activa el reproductor web para escuchar la
                    sala
                  </IconButton>
                )}

                {!currentRoom.currentTrack &&
                  currentRoom.queue.length > 0 && (
                    <IconButton
                      variant="solid"
                      onClick={() =>
                        sendPlaybackCommand('play')
                      }
                      disabled={!canControlRoom}
                    >
                      Iniciar cola de la sala
                    </IconButton>
                  )}

                {currentRoom.currentTrack &&
                  !followRoom && (
                    <IconButton
                      variant="solid"
                      onClick={onJoinPlayback}
                      disabled={!player.isReady}
                    >
                      Unirme a la reproduccion
                    </IconButton>
                  )}

                {currentRoom.currentTrack &&
                  followRoom &&
                  !locallySynchronized && (
                    <IconButton
                      variant="outline"
                      onClick={onJoinPlayback}
                      disabled={!player.isReady}
                    >
                      Sincronizarme con la sala
                    </IconButton>
                  )}

                {currentRoom.currentTrack &&
                  followRoom &&
                  locallySynchronized && (
                    <IconButton
                      variant="solid"
                      className="!bg-white !text-black"
                      onClick={() =>
                        sendPlaybackCommand(
                          currentRoom.isPlaying
                            ? 'pause'
                            : 'play',
                        )
                      }
                      disabled={
                        !player.isReady || !canControlRoom
                      }
                    >
                      {currentRoom.isPlaying
                        ? 'Pausar sala'
                        : 'Reanudar sala'}
                    </IconButton>
                  )}

                <IconButton
                  variant="outline"
                  onClick={() =>
                    sendPlaybackCommand('previous')
                  }
                  disabled={
                    !player.isReady ||
                    !canControlRoom ||
                    currentRoom.history.length === 0
                  }
                >
                  Anterior
                </IconButton>

                <IconButton
                  variant="outline"
                  onClick={() =>
                    currentRoom.skipMode === 'vote'
                      ? toggleSkipVote()
                      : sendPlaybackCommand('next')
                  }
                  disabled={
                    !player.isReady ||
                    !currentRoom.currentTrack ||
                    (currentRoom.skipMode === 'direct' &&
                      !canControlRoom)
                  }
                >
                  {currentRoom.skipMode === 'vote'
                    ? userVotedToSkip
                      ? 'Retirar voto'
                      : 'Votar para saltar'
                    : 'Siguiente'}
                </IconButton>

                <IconButton
                  variant="ghost"
                  onClick={clearQueue}
                >
                  Vaciar cola
                </IconButton>
              </div>

              {localSynchronizationError && (
                <p className="mt-3 text-sm text-[var(--accent-rose)]">
                  {localSynchronizationError}
                </p>
              )}

              {currentRoom.currentTrack &&
                currentRoom.skipMode === 'vote' &&
                skipVote && (
                  <div className="mt-3 rounded-xl border border-white/8 bg-black/15 p-3 text-sm text-[var(--text-secondary)]">
                    <p>
                      {skipVote.votes.length} de{' '}
                      {skipVote.requiredVotes} votos.
                    </p>
                    <p className="text-[var(--text-muted)]">
                      La cancion se saltara al alcanzar{' '}
                      {skipVote.requiredVotes} votos.
                    </p>
                    {skipVote.voterProfiles.length > 0 && (
                      <p className="mt-1 text-[var(--text-secondary)]">
                        Votaron:{' '}
                        {skipVote.voterProfiles
                          .map((voter) => voter.displayName)
                          .join(', ')}
                      </p>
                    )}
                  </div>
                )}

              <div className="mt-5">
                <p className="text-sm text-[var(--text-secondary)]">
                  Reproduciendo ahora
                </p>

                <div className="mt-2">
                  {currentRoom.currentTrack ? (
                    <TrackCard
                      track={currentRoom.currentTrack}
                      label="Ahora"
                    />
                  ) : (
                    <p className="text-sm text-[var(--text-muted)]">
                      No hay mas canciones en cola.
                    </p>
                  )}
                </div>
              </div>

              {currentRoom.currentTrack && (
                <div className="mt-5 rounded-xl border border-white/8 bg-black/15 p-4">
                  <p className="text-sm text-[var(--text-secondary)]">
                    Reacciones
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {reactionOptions.map((option) => {
                      const count =
                        currentRoom.reactionState.counts.find(
                          (item) =>
                            item.reaction === option.reaction,
                        );

                      const isSelected =
                        selectedReaction === option.reaction;

                      return (
                        <motion.button
                          key={option.reaction}
                          type="button"
                          aria-label={option.label}
                          whileHover={{ scale: 1.08 }}
                          whileTap={{ scale: 0.92 }}
                          onClick={() =>
                            setReaction(option.reaction)
                          }
                          className={`rounded-full border px-3 py-2 text-sm transition ${
                            isSelected
                              ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/10'
                              : 'border-white/10 hover:border-white/25'
                          }`}
                          title={
                            count?.users
                              .map((item) => item.displayName)
                              .join(', ') || option.label
                          }
                        >
                          {option.reaction}{' '}
                          <span className="text-[var(--text-muted)]">
                            {count?.count ?? 0}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-5">
                <p className="text-sm text-[var(--text-secondary)]">
                  Cola
                </p>

                <div className="mt-2">
                  <QueueList
                    queue={currentRoom.queue}
                    onRemove={removeFromQueue}
                  />
                </div>
              </div>

              <div className="mt-5">
                <ChatPanel
                  messages={chatMessages}
                  currentUserId={userId}
                  onSend={sendChatMessage}
                />
              </div>

              <form
                onSubmit={handleAddToPlaylist}
                className="mt-5 flex flex-col gap-3 sm:flex-row"
              >
                <input
                  value={playlistTrack}
                  onChange={(event) =>
                    setPlaylistTrack(event.target.value)
                  }
                  placeholder="URL, URI o ID para playlist"
                  className="flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none transition focus:border-[var(--accent-violet)]"
                />

                <IconButton variant="outline" type="submit">
                  Agregar a playlist
                </IconButton>
              </form>

              <div className="mt-5">
                <PlaylistPanel
                  playlist={currentRoom.playlist}
                  onAddTrackToQueue={addPlaylistTrackToQueue}
                  onAddAllToQueue={addPlaylistToQueue}
                  onRemove={removeFromPlaylist}
                />
              </div>

              <div className="mt-5 rounded-xl border border-white/8 bg-black/15 p-4">
                <p className="text-sm text-[var(--text-secondary)]">
                  Sincronizacion
                </p>

                <p className="mt-2 text-sm text-[var(--text-muted)]">
                  {!player.isReady
                    ? 'Activa el reproductor web para escuchar la sala.'
                    : followRoom && locallySynchronized
                      ? 'Escuchando la sala.'
                      : followRoom
                        ? 'Tu reproductor esta desincronizado.'
                        : currentRoom.currentTrack
                          ? 'La sala esta reproduciendo. Puedes unirte cuando quieras.'
                          : 'Sin cancion activa.'}
                </p>

                <div className="mt-3 space-y-2">
                  <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={followRoom}
                      onChange={(event) =>
                        onFollowRoomChange(
                          event.target.checked,
                        )
                      }
                      disabled={!player.isReady}
                      className="h-4 w-4 accent-[var(--accent-emerald)]"
                    />
                    Seguir reproduccion de la sala
                  </label>

                  <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={autoFollowRoomPlayback}
                      onChange={(event) =>
                        onAutoFollowRoomPlaybackChange(
                          event.target.checked,
                        )
                      }
                      className="h-4 w-4 accent-[var(--accent-emerald)]"
                    />
                    Seguir automaticamente la reproduccion de
                    la sala
                  </label>

                  <label className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={showReactionEffects}
                      onChange={(event) =>
                        onShowReactionEffectsChange(
                          event.target.checked,
                        )
                      }
                      className="h-4 w-4 accent-[var(--accent-emerald)]"
                    />
                    Mostrar efectos de reacciones
                  </label>
                </div>

                {driftMs !== null && (
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    Desfase aproximado: {driftMs} ms
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatedCard>
  );
}
