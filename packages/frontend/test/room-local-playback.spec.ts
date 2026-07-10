import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  createReactionBurst,
  estimateRoomPositionMs,
  isLocallySynchronized,
  rememberProcessedId,
  shouldShowJoinPlayback,
} from '../src/lib/room-local-playback';
import type { Room } from '../src/types/room';

const room = {
  id: 'room',
  currentTrack: {
    id: 'track-row',
    spotifyTrackId: 'track',
    uri: 'spotify:track:track',
    name: 'Cancion',
    artists: ['Artista'],
    albumName: 'Album',
    imageUrl: null,
    durationMs: 180_000,
    addedByUserId: 'host',
    addedByDisplayName: 'Eduardo',
    addedAt: '2026-07-08T12:00:00.000Z',
  },
  isPlaying: true,
  playbackVersion: 7,
} as Room;

describe('room local playback helpers', () => {
  it('calcula posicion estimada al entrar a una reproduccion activa', () => {
    expect(
      estimateRoomPositionMs(
        10_000,
        1_000,
        true,
        180_000,
        2_500,
      ),
    ).toBe(11_500);
  });

  it('limita la posicion estimada a la duracion', () => {
    expect(
      estimateRoomPositionMs(
        179_000,
        1_000,
        true,
        180_000,
        10_000,
      ),
    ).toBe(180_000);
  });

  it('detecta cuando debe mostrar unirse a la reproduccion', () => {
    expect(shouldShowJoinPlayback(room, false)).toBe(true);
    expect(shouldShowJoinPlayback(room, true)).toBe(false);
  });

  it('marca sincronizacion local por URI y playbackVersion', () => {
    expect(
      isLocallySynchronized(
        room,
        'spotify:track:track',
        7,
      ),
    ).toBe(true);
    expect(
      isLocallySynchronized(
        room,
        'spotify:track:track',
        6,
      ),
    ).toBe(false);
  });

  it('deduplica bursts y limita IDs procesados', () => {
    const processedIds = new Set<string>();

    expect(rememberProcessedId(processedIds, 'a', 2)).toBe(true);
    expect(rememberProcessedId(processedIds, 'a', 2)).toBe(false);
    expect(rememberProcessedId(processedIds, 'b', 2)).toBe(true);
    expect(rememberProcessedId(processedIds, 'c', 2)).toBe(true);
    expect(processedIds.has('a')).toBe(false);
  });

  it('crea bursts con posicion estable sin controlar Spotify', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-08T12:00:00.000Z'));
    const burst = createReactionBurst({
      id: 'burst-1',
      roomId: 'room',
      spotifyTrackId: 'track',
      playbackVersion: 7,
      reaction: '🔥',
      displayName: 'Invitada',
      createdAt: '2026-07-08T12:00:00.000Z',
    });

    expect(burst).toMatchObject({
      reaction: '🔥',
      xPercent: expect.any(Number),
      receivedAt: Date.now(),
    });
    vi.useRealTimers();
  });
});
