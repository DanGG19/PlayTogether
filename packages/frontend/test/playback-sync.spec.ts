import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  estimateRemotePosition,
  getHostPlaybackSyncSignature,
  getRemotePlaybackDecision,
  shouldSendHostPlaybackSync,
  shouldEmitHostPlaybackState,
  shouldIgnoreRemotePlaybackState,
} from '../src/lib/playback-sync';
import type { PlaybackState } from '../src/types/room';

function createPlaybackState(
  overrides: Partial<PlaybackState> = {},
): PlaybackState {
  return {
    roomId: 'room-id',
    playbackVersion: 1,
    trackUri: 'spotify:track:remote',
    track: null,
    isPlaying: true,
    position: 1_000,
    lastUpdated: 10_000,
    senderId: 'host',
    ...overrides,
  };
}

describe('playback sync utilities', () => {
  it('calcula la posicion esperada del estado remoto', () => {
    expect(
      estimateRemotePosition(
        createPlaybackState(),
        12_000,
        10_000,
      ),
    ).toBe(3_000);
  });

  it('no requiere seek si el desfase es menor al umbral', () => {
    const decision = getRemotePlaybackDecision(
      createPlaybackState(),
      {
        trackUri: 'spotify:track:remote',
        paused: false,
        position: 2_500,
        duration: 10_000,
      },
      null,
      12_000,
    );

    expect(decision.shouldSeek).toBe(false);
  });

  it('requiere seek si el desfase supera el umbral', () => {
    const decision = getRemotePlaybackDecision(
      createPlaybackState(),
      {
        trackUri: 'spotify:track:remote',
        paused: false,
        position: 1_000,
        duration: 10_000,
      },
      null,
      12_000,
    );

    expect(decision.shouldSeek).toBe(true);
    expect(decision.estimatedPosition).toBe(3_000);
  });

  it('ignora un estado remoto obsoleto', () => {
    expect(
      shouldIgnoreRemotePlaybackState(
        createPlaybackState({ lastUpdated: 10_000 }),
        10_001,
      ),
    ).toBe(true);
  });

  it('evita reemitir estados recibidos remotamente', () => {
    expect(
      shouldEmitHostPlaybackState(true, true, true),
    ).toBe(false);
  });

  it('no reenvia dos payloads iguales', () => {
    const payload = {
      roomId: 'room-id',
      trackUri: 'spotify:track:remote',
      isPlaying: true,
      position: 1000,
    };

    expect(
      shouldSendHostPlaybackSync(
        payload,
        {
          signature:
            getHostPlaybackSyncSignature(payload),
          sentAt: 10_000,
        },
        12_000,
        2_000,
        true,
      ),
    ).toBe(false);
  });

  it('permite enviar inmediatamente un cambio de pista', () => {
    expect(
      shouldSendHostPlaybackSync(
        {
          roomId: 'room-id',
          trackUri: 'spotify:track:nueva',
          isPlaying: true,
          position: 1000,
        },
        {
          signature:
            'room-id|spotify:track:anterior|playing|1000',
          sentAt: 10_000,
        },
        10_100,
        2_000,
        true,
      ),
    ).toBe(true);
  });

  it('permite enviar posicion periodica cuando se cumple el intervalo', () => {
    expect(
      shouldSendHostPlaybackSync(
        {
          roomId: 'room-id',
          trackUri: 'spotify:track:remote',
          isPlaying: true,
          position: 3000,
        },
        {
          signature:
            'room-id|spotify:track:remote|playing|1000',
          sentAt: 10_000,
        },
        12_000,
        2_000,
        false,
      ),
    ).toBe(true);
  });
});
