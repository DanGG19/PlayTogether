export interface TrackEndSnapshot {
  trackId: string | null;
  paused: boolean;
  position: number;
  duration: number;
}

export function getTrackEndCoordinator(
  hostId: string,
  connectedUserIds: string[],
): string | null {
  if (connectedUserIds.includes(hostId)) {
    return hostId;
  }

  return connectedUserIds[0] ?? null;
}

export function shouldNotifyTrackEnded(params: {
  currentUserId: string | null;
  coordinatorId: string | null;
  activeTrackId: string;
  localTrackId: string | null;
  previous: TrackEndSnapshot;
  current: TrackEndSnapshot;
  notificationKey: string;
  lastNotificationKey: string | null;
}): boolean {
  if (
    !params.currentUserId ||
    params.currentUserId !== params.coordinatorId ||
    params.localTrackId !== params.activeTrackId ||
    params.previous.trackId !== params.localTrackId ||
    params.notificationKey === params.lastNotificationKey
  ) {
    return false;
  }

  const remainingMs =
    params.current.duration > 0
      ? params.current.duration - params.current.position
      : Number.MAX_SAFE_INTEGER;
  const nearEnd =
    params.current.duration > 0 &&
    params.current.position >=
      Math.max(0, params.current.duration - 1200);
  const endedByPause =
    !params.previous.paused &&
    params.current.paused &&
    remainingMs <= 1500;

  return nearEnd || endedByPause;
}
