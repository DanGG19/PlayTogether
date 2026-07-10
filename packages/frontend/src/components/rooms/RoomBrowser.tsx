'use client';

import { type FormEvent, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { Room } from '@/types/room';

interface RoomBrowserProps {
  rooms: Room[];
  myRooms: Room[];
  userId: string | null | undefined;
  isConnected: boolean;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (roomCode: string) => void;
  onEnterRoom: (roomId: string) => void;
  onAbandonRoom: (roomId: string) => void;
}

export function RoomBrowser({
  rooms,
  myRooms,
  userId,
  isConnected,
  onCreateRoom,
  onJoinRoom,
  onEnterRoom,
  onAbandonRoom,
}: Readonly<RoomBrowserProps>) {
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');

  function handleCreateRoom(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault();
    onCreateRoom(roomName);
    setRoomName('');
  }

  function handleJoinRoom(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault();
    onJoinRoom(roomCode);
    setRoomCode('');
  }

  return (
    <>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <form
          onSubmit={handleCreateRoom}
          className="flex flex-col gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-4"
        >
          <label className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Nueva sala
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={roomName}
              onChange={(event) =>
                setRoomName(event.target.value)
              }
              maxLength={80}
              placeholder="Nombre de la sala"
              className="flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none transition focus:border-[var(--accent-emerald)]"
            />

            <IconButton
              variant="solid"
              disabled={!isConnected}
              type="submit"
            >
              Crear sala
            </IconButton>
          </div>
        </form>

        <form
          onSubmit={handleJoinRoom}
          className="flex flex-col gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-4"
        >
          <label className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Unirse con codigo
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={roomCode}
              onChange={(event) =>
                setRoomCode(event.target.value)
              }
              maxLength={36}
              placeholder="Codigo o ID de sala"
              className="flex-1 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm uppercase outline-none transition focus:border-[var(--accent-violet)]"
            />

            <IconButton
              variant="outline"
              disabled={!isConnected}
              type="submit"
            >
              Unirse
            </IconButton>
          </div>
        </form>
      </div>

      <div className="mt-6 rounded-xl border border-white/8 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-medium">Mis salas</h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Se mantienen solo mientras el backend este
              encendido.
            </p>
          </div>
        </div>

        {myRooms.length === 0 ? (
          <div className="mt-3">
            <EmptyState title="Todavia no perteneces a ninguna sala en memoria" />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <AnimatePresence initial={false}>
              {myRooms.map((savedRoom) => (
                <motion.article
                  layout
                  key={savedRoom.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="flex flex-col gap-3 rounded-lg border border-white/8 bg-black/10 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">
                        {savedRoom.name}
                      </p>
                      <StatusBadge
                        tone={
                          savedRoom.hostId === userId
                            ? 'violet'
                            : 'neutral'
                        }
                      >
                        {savedRoom.hostId === userId
                          ? 'Host'
                          : 'Miembro'}
                      </StatusBadge>
                    </div>
                    <p className="text-sm text-[var(--text-muted)]">
                      Codigo: {savedRoom.roomCode}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Miembros:{' '}
                      {savedRoom.memberProfiles.length} ·
                      Conectados:{' '}
                      {savedRoom.connectedUserIds.length} ·
                      Canciones: {savedRoom.playlist.length}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <IconButton
                      variant="outline"
                      onClick={() =>
                        onEnterRoom(savedRoom.id)
                      }
                      disabled={!isConnected}
                    >
                      Entrar
                    </IconButton>

                    {savedRoom.hostId !== userId && (
                      <IconButton
                        variant="danger"
                        onClick={() =>
                          onAbandonRoom(savedRoom.id)
                        }
                      >
                        Abandonar
                      </IconButton>
                    )}
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {rooms.length === 0 ? (
          <EmptyState
            title="Todavia no existen salas activas"
            description="Crea la primera sala para empezar a compartir musica."
          />
        ) : (
          <AnimatePresence initial={false}>
            {rooms.map((room) => (
              <motion.article
                layout
                key={room.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex flex-col gap-4 rounded-xl border border-white/8 bg-white/[0.03] p-4 transition hover:border-white/15 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <h3 className="font-medium">{room.name}</h3>

                  <p className="text-sm text-[var(--text-muted)]">
                    Host:{' '}
                    {room.memberProfiles.find(
                      (member) =>
                        member.userId === room.hostId,
                    )?.displayName ?? 'Usuario de Spotify'}
                  </p>

                  <p className="text-sm text-[var(--text-muted)]">
                    Codigo: {room.roomCode}
                  </p>

                  <p className="text-sm text-[var(--text-muted)]">
                    {room.participants.length} participante(s)
                  </p>
                </div>

                <IconButton
                  variant="outline"
                  onClick={() => onJoinRoom(room.roomCode)}
                  disabled={!isConnected}
                >
                  Unirse
                </IconButton>
              </motion.article>
            ))}
          </AnimatePresence>
        )}
      </div>
    </>
  );
}
