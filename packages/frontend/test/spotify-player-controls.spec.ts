import {
  describe,
  expect,
  it,
} from 'vitest';

import { volumePercentToSdkVolume } from '../src/lib/spotify-player-controls';

describe('volumePercentToSdkVolume', () => {
  it('convierte 0 % a 0', () => {
    expect(volumePercentToSdkVolume(0)).toBe(0);
  });

  it('convierte 50 % a 0.5', () => {
    expect(volumePercentToSdkVolume(50)).toBe(0.5);
  });

  it('convierte 100 % a 1', () => {
    expect(volumePercentToSdkVolume(100)).toBe(1);
  });

  it('limita valores fuera de rango', () => {
    expect(volumePercentToSdkVolume(-20)).toBe(0);
    expect(volumePercentToSdkVolume(140)).toBe(1);
  });
});
