'use client';

import { AnimatePresence, motion } from 'framer-motion';

import { StatusBadge } from '@/components/ui/StatusBadge';
import type { Room } from '@/types/room';

interface ParticipantsListProps {
  room: Room;
}

function getPlaybackLabel(
  room: Room,
  memberUserId: string,
  isConnected: boolean,
): string {
  const presence = room.playbackPresence.find(
    (item) => item.userId === memberUserId,
  );

  if (!isConnected || !presence?.playerReady) {
    return 'Reproductor no activado';
  }

  if (
    presence.followingRoomPlayback &&
    presence.synchronizedPlaybackVersion ===
      room.playbackVersion
  ) {
    return 'Escuchando';
  }

  if (presence.followingRoomPlayback) {
    return 'Desincronizado';
  }

  return 'No sigue la sala';
}

function initialsFromName(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function ParticipantsList({
  room,
}: Readonly<ParticipantsListProps>) {
  const listeningCount = room.playbackPresence.filter(
    (presence) => presence.followingRoomPlayback,
  ).length;

  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Participantes
        </p>

        <StatusBadge tone="emerald" dot>
          {listeningCount} escuchando
        </StatusBadge>
      </div>

      <p className="mt-1 text-xs text-[var(--text-muted)]">
        {room.memberProfiles.length} miembros ·{' '}
        {room.connectedUserIds.length} conectados
      </p>

      <ul className="mt-3 space-y-2">
        <AnimatePresence initial={false}>
          {room.memberProfiles.map((member) => (
            <motion.li
              layout
              key={member.userId}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18 }}
              className="flex items-center gap-3 rounded-lg border border-white/5 bg-black/10 px-3 py-2"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[var(--surface-3)] text-xs font-semibold text-[var(--text-secondary)]">
                {member.avatarUrl ? (
                  <div
                    aria-hidden="true"
                    className="h-full w-full bg-cover bg-center"
                    style={{
                      backgroundImage: `url("${member.avatarUrl}")`,
                    }}
                  />
                ) : (
                  initialsFromName(member.displayName)
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-[var(--text-primary)]">
                  {member.displayName}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {getPlaybackLabel(
                    room,
                    member.userId,
                    member.isConnected,
                  )}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <StatusBadge
                  tone={
                    member.role === 'host'
                      ? 'violet'
                      : 'neutral'
                  }
                >
                  {member.role === 'host' ? 'Host' : 'Miembro'}
                </StatusBadge>

                <StatusBadge
                  tone={
                    member.isConnected ? 'emerald' : 'outline'
                  }
                  dot
                >
                  {member.isConnected
                    ? 'Conectado'
                    : 'Desconectado'}
                </StatusBadge>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
