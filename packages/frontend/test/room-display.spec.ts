import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  formatTrackDuration,
  getQueuePositionLabel,
  getTrackArtworkLabel,
} from '../src/lib/room-display';
import {
  getTrackEndCoordinator,
  shouldNotifyTrackEnded,
} from '../src/lib/room-playback-coordination';

describe('room display helpers', () => {
  it('formatea duracion como m:ss', () => {
    expect(formatTrackDuration(185_000)).toBe('3:05');
  });

  it('expone fallback cuando no hay portada', () => {
    expect(getTrackArtworkLabel(null)).toBe('Sin portada');
  });

  it('diferencia siguiente del resto de la cola', () => {
    expect(getQueuePositionLabel(0)).toBe('Siguiente');
    expect(getQueuePositionLabel(2)).toBe('#3');
  });
});

describe('room playback coordination', () => {
  it('usa el host como coordinador cuando esta conectado', () => {
    expect(
      getTrackEndCoordinator('host', ['guest', 'host']),
    ).toBe('host');
  });

  it('usa otro participante cuando el host no esta conectado', () => {
    expect(
      getTrackEndCoordinator('host', ['guest']),
    ).toBe('guest');
  });

  it('notifica fin de pista solo una vez por version', () => {
    const params = {
      currentUserId: 'host',
      coordinatorId: 'host',
      activeTrackId: 'track',
      localTrackId: 'track',
      previous: {
        trackId: 'track',
        paused: false,
        position: 178_000,
        duration: 180_000,
      },
      current: {
        trackId: 'track',
        paused: true,
        position: 179_000,
        duration: 180_000,
      },
      notificationKey: 'room:track:1',
      lastNotificationKey: null,
    };

    expect(shouldNotifyTrackEnded(params)).toBe(true);
    expect(
      shouldNotifyTrackEnded({
        ...params,
        lastNotificationKey: 'room:track:1',
      }),
    ).toBe(false);
  });

  it('evita que un participante no coordinador avance la cola', () => {
    expect(
      shouldNotifyTrackEnded({
        currentUserId: 'guest',
        coordinatorId: 'host',
        activeTrackId: 'track',
        localTrackId: 'track',
        previous: {
          trackId: 'track',
          paused: false,
          position: 178_000,
          duration: 180_000,
        },
        current: {
          trackId: 'track',
          paused: true,
          position: 179_000,
          duration: 180_000,
        },
        notificationKey: 'room:track:1',
        lastNotificationKey: null,
      }),
    ).toBe(false);
  });
});
