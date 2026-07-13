import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { BadRequestException } from '@nestjs/common';

import {
  AUTH_CODE_TTL_MS,
  AuthCodeService,
} from '../src/auth/auth-code.service';

describe('AuthCodeService', () => {
  it('consume un codigo temporal valido', () => {
    const service = new AuthCodeService();
    const token = 'music-room-jwt';

    const code = service.createCode(token);

    expect(service.consumeCode(code)).toBe(token);
  });

  it('rechaza un codigo inexistente', () => {
    const service = new AuthCodeService();

    expect(() =>
      service.consumeCode('codigo-inexistente'),
    ).toThrow(BadRequestException);
  });

  it('rechaza un codigo expirado', () => {
    vi.useFakeTimers();
    const service = new AuthCodeService();
    const now = new Date('2026-07-07T12:00:00.000Z');
    vi.setSystemTime(now);

    const code = service.createCode('music-room-jwt');
    vi.setSystemTime(
      new Date(now.getTime() + AUTH_CODE_TTL_MS + 1),
    );

    expect(() => service.consumeCode(code)).toThrow(
      BadRequestException,
    );
    vi.useRealTimers();
  });

  it('rechaza un segundo consumo del mismo codigo', () => {
    const service = new AuthCodeService();
    const code = service.createCode('music-room-jwt');

    expect(service.consumeCode(code)).toBe(
      'music-room-jwt',
    );
    expect(() => service.consumeCode(code)).toThrow(
      BadRequestException,
    );
  });

  it('limpia codigos expirados', () => {
    vi.useFakeTimers();
    const service = new AuthCodeService();
    const now = new Date('2026-07-07T12:00:00.000Z');
    vi.setSystemTime(now);

    const expiredCode = service.createCode('expired');
    vi.setSystemTime(
      new Date(now.getTime() + AUTH_CODE_TTL_MS + 1),
    );
    const validCode = service.createCode('valid');

    expect(service.consumeCode(validCode)).toBe('valid');
    expect(() => service.consumeCode(expiredCode)).toThrow(
      BadRequestException,
    );
    vi.useRealTimers();
  });
});
