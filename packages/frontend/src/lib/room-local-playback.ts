import type {
  ReactionBurst,
  ReactionBurstPayload,
  Room,
} from '@/types/room';

export function estimateRoomPositionMs(
  positionMs: number,
  serverTimestamp: number,
  isPlaying: boolean,
  durationMs: number,
  now = Date.now(),
): number {
  const estimatedPosition =
    positionMs + (isPlaying ? now - serverTimestamp : 0);

  return Math.min(
    Math.max(0, estimatedPosition),
    Math.max(0, durationMs),
  );
}

export function isLocallySynchronized(
  room: Room | null,
  localTrackUri: string | null,
  lastAppliedPlaybackVersion: number | null,
): boolean {
  if (!room?.currentTrack) {
    return false;
  }

  return (
    room.currentTrack.uri === localTrackUri &&
    room.playbackVersion === lastAppliedPlaybackVersion
  );
}

export function shouldShowJoinPlayback(
  room: Room | null,
  followingRoomPlayback: boolean,
): boolean {
  return Boolean(
    room?.currentTrack &&
      room.isPlaying &&
      !followingRoomPlayback,
  );
}

export function createReactionBurst(
  payload: ReactionBurstPayload,
): ReactionBurst {
  return {
    ...payload,
    xPercent: getStableBurstXPercent(payload.id),
    receivedAt: Date.now(),
  };
}

export function rememberProcessedId(
  processedIds: Set<string>,
  id: string,
  limit: number,
): boolean {
  if (processedIds.has(id)) {
    return false;
  }

  processedIds.add(id);

  while (processedIds.size > limit) {
    const [oldestId] = processedIds;
    processedIds.delete(oldestId);
  }

  return true;
}

function getStableBurstXPercent(id: string): number {
  const hash = Array.from(id).reduce(
    (value, char) =>
      (value * 31 + char.charCodeAt(0)) % 1000,
    7,
  );

  return 12 + (hash % 76);
}
