import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { HttpService } from '@nestjs/axios';
import {
  describe,
  expect,
  it,
} from 'vitest';
import { Response } from 'express';

import { AuthCodeService } from '../src/auth/auth-code.service';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { UsersService } from '../src/users/users.service';

class TestAuthService extends AuthService {
  constructor() {
    super(
      {} as HttpService,
      {} as ConfigService,
      {} as JwtService,
      {} as UsersService,
    );
  }

  override async handleSpotifyCallback(): Promise<{
    accessToken: string;
    user: never;
  }> {
    return {
      accessToken: 'real-jwt',
      user: undefined as never,
    };
  }
}

describe('AuthController', () => {
  it('redirige el callback con codigo temporal y sin JWT en la URL', async () => {
    const controller = new AuthController(
      new TestAuthService(),
      new AuthCodeService(),
      new ConfigService({
        CORS_ORIGIN: 'http://localhost:3000',
      }),
    );
    const redirects: string[] = [];
    const response = {
      clearCookie: () => response,
      redirect: (url: string) => {
        redirects.push(url);
        return response;
      },
    };

    await controller.spotifyCallback(
      'spotify-code',
      undefined,
      'state',
      {
        cookies: {
          music_room_spotify_oauth_state: 'state',
        },
      } as never,
      response as unknown as Response,
    );

    expect(redirects).toHaveLength(1);
    expect(redirects[0]).toContain('/auth/callback?code=');
    expect(redirects[0]).not.toContain('token=');
    expect(redirects[0]).not.toContain('real-jwt');
  });
});
