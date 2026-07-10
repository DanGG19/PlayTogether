import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PublicUser } from './interfaces/public-user.interface';
import { SpotifyProfile } from './interfaces/spotify-profile.interface';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async findOrCreateFromSpotifyProfile(
    profile: SpotifyProfile,
    accessToken: string,
    refreshToken: string | null,
    expiresIn: number,
  ): Promise<User> {
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + expiresIn);

    let user = await this.findBySpotifyId(profile.id);

    if (user) {
      user.accessToken = accessToken;
      user.refreshToken = refreshToken ?? user.refreshToken;
      user.tokenExpiresAt = expiresAt;
      user.displayName = profile.display_name ?? null;
      user.email = profile.email ?? null;
      user.country = profile.country ?? null;
      user.product = profile.product ?? null;
    } else {
      user = this.userRepository.create({
        spotifyId: profile.id,
        displayName: profile.display_name ?? null,
        email: profile.email ?? null,
        country: profile.country ?? null,
        product: profile.product ?? null,
        accessToken,
        refreshToken,
        tokenExpiresAt: expiresAt,
      });
    }

    return this.userRepository.save(user);
  }

  async upsertFromSpotify(
    profile: SpotifyProfile,
    accessToken: string,
    refreshToken: string | null,
    expiresIn: number,
  ): Promise<User> {
    return this.findOrCreateFromSpotifyProfile(
      profile,
      accessToken,
      refreshToken,
      expiresIn,
    );
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  async findBySpotifyId(
    spotifyId: string,
  ): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect([
        'user.accessToken',
        'user.refreshToken',
        'user.tokenExpiresAt',
      ])
      .where('user.spotifyId = :spotifyId', { spotifyId })
      .getOne();
  }

  async findByIdWithSpotifyCredentials(
    id: string,
  ): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect([
        'user.accessToken',
        'user.refreshToken',
        'user.tokenExpiresAt',
      ])
      .where('user.id = :id', { id })
      .getOne();
  }

  async updateSpotifyTokens(
    id: string,
    accessToken: string,
    refreshToken: string | null,
    tokenExpiresAt: Date,
  ): Promise<void> {
    const user =
      await this.findByIdWithSpotifyCredentials(id);

    if (!user) {
      return;
    }

    user.accessToken = accessToken;
    user.refreshToken = refreshToken ?? user.refreshToken;
    user.tokenExpiresAt = tokenExpiresAt;

    await this.userRepository.save(user);
  }

  toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      spotifyId: user.spotifyId,
      displayName: user.displayName,
      email: user.email,
      country: user.country,
      product: user.product,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
