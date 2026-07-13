import {
  describe,
  expect,
  it,
} from 'vitest';

import { User } from '../src/users/user.entity';
import { UsersService } from '../src/users/users.service';

class MemoryUserRepository {
  user: User | null = null;

  create(input: Partial<User>): User {
    return Object.assign(new User(), input);
  }

  save(user: User): Promise<User> {
    this.user = user;
    return Promise.resolve(user);
  }

  findOne(): Promise<User | null> {
    return Promise.resolve(this.user);
  }

  createQueryBuilder() {
    return {
      addSelect: () => ({
        where: () => ({
          getOne: () => Promise.resolve(this.user),
        }),
      }),
    };
  }
}

describe('UsersService', () => {
  it('conserva el refresh token existente si Spotify no devuelve uno nuevo', async () => {
    const repository = new MemoryUserRepository();
    const service = new UsersService(repository as never);
    repository.user = Object.assign(new User(), {
      id: 'user-id',
      spotifyId: 'spotify-id',
      displayName: 'Viejo',
      email: 'old@example.com',
      country: 'SV',
      product: 'premium',
      accessToken: 'old-access',
      refreshToken: 'refresh-existente',
      tokenExpiresAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.findOrCreateFromSpotifyProfile(
      {
        id: 'spotify-id',
        display_name: 'Nuevo',
        email: 'new@example.com',
        country: 'SV',
        product: 'premium',
      },
      'new-access',
      null,
      3600,
    );

    expect(repository.user?.refreshToken).toBe(
      'refresh-existente',
    );
  });

  it('PublicUser no contiene credenciales ni expiracion de Spotify', () => {
    const service = new UsersService(
      new MemoryUserRepository() as never,
    );
    const user = Object.assign(new User(), {
      id: 'user-id',
      spotifyId: 'spotify-id',
      displayName: 'Usuario',
      email: 'user@example.com',
      country: 'SV',
      product: 'premium',
      accessToken: 'spotify-access',
      refreshToken: 'spotify-refresh',
      tokenExpiresAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const publicUser = service.toPublicUser(user);

    expect('accessToken' in publicUser).toBe(false);
    expect('refreshToken' in publicUser).toBe(false);
    expect('tokenExpiresAt' in publicUser).toBe(false);
  });
});
