import type { PlaybackState } from '@/types/room';

export const playbackDriftThresholdMs = 750;

export interface LocalPlaybackSnapshot {
  trackUri: string | null;
  paused: boolean;
  position: number;
  duration: number;
}

export interface RemotePlaybackDecision {
  shouldApply: boolean;
  shouldLoadTrack: boolean;
  shouldSeek: boolean;
  shouldResume: boolean;
  shouldPause: boolean;
  estimatedPosition: number;
  driftMs: number;
}

export interface HostPlaybackSyncPayload {
  roomId: string;
  trackUri: string | null;
  isPlaying: boolean;
  position: number;
}

export interface HostPlaybackSyncSnapshot {
  signature: string | null;
  sentAt: number;
}

export function estimateRemotePosition(
  playbackState: Pick<
    PlaybackState,
    'isPlaying' | 'position' | 'lastUpdated'
  >,
  now: number,
  duration: number,
): number {
  const elapsed = playbackState.isPlaying
    ? now - playbackState.lastUpdated
    : 0;

  const maxPosition =
    duration > 0 ? duration : Number.MAX_SAFE_INTEGER;

  return Math.max(
    0,
    Math.min(maxPosition, playbackState.position + elapsed),
  );
}

export function shouldIgnoreRemotePlaybackState(
  playbackState: Pick<PlaybackState, 'lastUpdated'>,
  lastAppliedRemoteState: number | null,
): boolean {
  return (
    lastAppliedRemoteState !== null &&
    playbackState.lastUpdated <= lastAppliedRemoteState
  );
}

export function getRemotePlaybackDecision(
  playbackState: PlaybackState,
  localState: LocalPlaybackSnapshot,
  lastAppliedRemoteState: number | null,
  now: number,
  driftThresholdMs = playbackDriftThresholdMs,
): RemotePlaybackDecision {
  if (
    shouldIgnoreRemotePlaybackState(
      playbackState,
      lastAppliedRemoteState,
    )
  ) {
    return {
      shouldApply: false,
      shouldLoadTrack: false,
      shouldSeek: false,
      shouldResume: false,
      shouldPause: false,
      estimatedPosition: localState.position,
      driftMs: 0,
    };
  }

  const estimatedPosition = estimateRemotePosition(
    playbackState,
    now,
    localState.duration,
  );

  const drift =
    estimatedPosition - localState.position;

  return {
    shouldApply: true,
    shouldLoadTrack:
      Boolean(playbackState.trackUri) &&
      localState.trackUri !== playbackState.trackUri,
    shouldSeek: Math.abs(drift) > driftThresholdMs,
    shouldResume:
      playbackState.isPlaying && localState.paused,
    shouldPause:
      !playbackState.isPlaying && !localState.paused,
    estimatedPosition,
    driftMs: Math.round(Math.abs(drift)),
  };
}

export function shouldEmitHostPlaybackState(
  isApplyingRemoteState: boolean,
  isHost: boolean,
  isPlayerReady: boolean,
): boolean {
  return (
    !isApplyingRemoteState && isHost && isPlayerReady
  );
}

export function getHostPlaybackSyncSignature(
  payload: HostPlaybackSyncPayload,
): string {
  return [
    payload.roomId,
    payload.trackUri ?? '',
    payload.isPlaying ? 'playing' : 'paused',
    String(Math.max(0, Math.round(payload.position))),
  ].join('|');
}

export function shouldSendHostPlaybackSync(
  payload: HostPlaybackSyncPayload,
  previous: HostPlaybackSyncSnapshot,
  now: number,
  minIntervalMs: number,
  force: boolean,
): boolean {
  const signature = getHostPlaybackSyncSignature(payload);

  if (signature === previous.signature) {
    return false;
  }

  if (!force && now - previous.sentAt < minIntervalMs) {
    return false;
  }

  return true;
}
