import {
  describe,
  expect,
  it,
} from 'vitest';

import { shouldApplyRemotePlaybackCommand } from '../src/lib/room-remote-command';
import type { RemotePlaybackCommand } from '../src/types/room';

const command: RemotePlaybackCommand = {
  roomId: 'room',
  action: 'play_track',
  trackUri: 'spotify:track:1234567890123456789012',
  positionMs: 0,
  playbackVersion: 2,
  transitionId: 'room:2:spotify:track:1234567890123456789012',
};

describe('remote room playback command', () => {
  it('aplica comandos nuevos de la sala actual', () => {
    expect(
      shouldApplyRemotePlaybackCommand(
        command,
        'room',
        new Set<string>(),
      ),
    ).toBe(true);
  });

  it('ignora comandos duplicados con el mismo transitionId', () => {
    expect(
      shouldApplyRemotePlaybackCommand(
        command,
        'room',
        new Set([command.transitionId]),
      ),
    ).toBe(false);
  });

  it('ignora comandos de otra sala', () => {
    expect(
      shouldApplyRemotePlaybackCommand(
        command,
        'otra-sala',
        new Set<string>(),
      ),
    ).toBe(false);
  });
});
