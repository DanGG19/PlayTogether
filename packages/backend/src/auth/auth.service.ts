import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

import { PublicUser } from '../users/interfaces/public-user.interface';
import { SpotifyProfile } from '../users/interfaces/spotify-profile.interface';
import { UsersService } from '../users/users.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';

interface SpotifyTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private httpService: HttpService,
    private configService: ConfigService,
    private jwtService: JwtService,
    private usersService: UsersService,
  ) {}

  async handleSpotifyCallback(
    code: string,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri:
        this.configService.getOrThrow<string>(
          'SPOTIFY_REDIRECT_URI',
        ),
      client_id:
        this.configService.getOrThrow<string>(
          'SPOTIFY_CLIENT_ID',
        ),
      client_secret:
        this.configService.getOrThrow<string>(
          'SPOTIFY_CLIENT_SECRET',
        ),
    });

    const tokenResponse =
      await this.exchangeSpotifyCode(params);

    const {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: expiresIn,
    } = tokenResponse;

    const profile =
      await this.fetchSpotifyProfile(accessToken);

    const user =
      await this.usersService.findOrCreateFromSpotifyProfile(
        profile,
        accessToken,
        refreshToken ?? null,
        expiresIn,
      );

    const payload: JwtPayload = {
      sub: user.id,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: this.usersService.toPublicUser(user),
    };
  }

  async getUserById(id: string): Promise<PublicUser> {
    const user = await this.usersService.findById(id);

    if (!user) {
      throw new NotFoundException(
        'El usuario autenticado no existe.',
      );
    }

    return this.usersService.toPublicUser(user);
  }

  private async exchangeSpotifyCode(
    params: URLSearchParams,
  ): Promise<SpotifyTokenResponse> {
    try {
      const tokenResponse = await firstValueFrom(
        this.httpService.post<SpotifyTokenResponse>(
          'https://accounts.spotify.com/api/token',
          params.toString(),
          {
            headers: {
              'Content-Type':
                'application/x-www-form-urlencoded',
            },
          },
        ),
      );

      return tokenResponse.data;
    } catch (error) {
      this.throwSafeSpotifyAuthException(
        error,
        'token',
      );
    }
  }

  private async fetchSpotifyProfile(
    accessToken: string,
  ): Promise<SpotifyProfile> {
    try {
      const profileResponse = await firstValueFrom(
        this.httpService.get<SpotifyProfile>(
          'https://api.spotify.com/v1/me',
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        ),
      );

      return profileResponse.data;
    } catch (error) {
      this.throwSafeSpotifyAuthException(
        error,
        'profile',
      );
    }
  }

  private throwSafeSpotifyAuthException(
    error: unknown,
    stage: 'token' | 'profile',
  ): never {
    if (!isAxiosError(error)) {
      throw error;
    }

    this.logger.warn(
      `Spotify OAuth fallo en etapa ${stage} con estado ${error.response?.status ?? 'sin_estado'}.`,
    );

    throw new BadGatewayException(
      'No fue posible completar la autenticacion con Spotify.',
    );
  }
}
