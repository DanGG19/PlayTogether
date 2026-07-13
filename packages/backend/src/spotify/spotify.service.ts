import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AxiosError,
  AxiosRequestConfig,
  isAxiosError,
} from 'axios';
import { firstValueFrom } from 'rxjs';

import { UsersService } from '../users/users.service';
import { PlayTrackDto } from './dto/play-track.dto';
import { SeekPlaybackDto } from './dto/seek-playback.dto';
import { TransferPlaybackDto } from './dto/transfer-playback.dto';
import { VolumeDto } from './dto/volume.dto';
import {
  SpotifyDevicesResponse,
} from './interfaces/spotify-device.interface';
import {
  SpotifyPlayback,
} from './interfaces/spotify-playback.interface';
import { SpotifyTrack } from './interfaces/spotify-track.interface';
import { SpotifyTokenResponse } from './interfaces/spotify-token-response.interface';

export interface SpotifyTokenResult {
  accessToken: string;
  expiresAt: string;
}

export interface SpotifyTrackMetadata {
  spotifyTrackId: string;
  uri: string;
  name: string;
  artists: string[];
  albumName: string;
  imageUrl: string | null;
  durationMs: number;
}

@Injectable()
export class SpotifyService {
  private readonly tokenRefreshWindowMs = 60_000;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  async getTokenForWebPlayback(
    userId: string,
  ): Promise<SpotifyTokenResult> {
    const credentials =
      await this.getValidSpotifyCredentials(userId);

    return {
      accessToken: credentials.accessToken,
      expiresAt: credentials.expiresAt.toISOString(),
    };
  }

  async getDevices(
    userId: string,
  ): Promise<SpotifyDevicesResponse> {
    return this.spotifyRequest<SpotifyDevicesResponse>(
      userId,
      {
        method: 'GET',
        url: '/me/player/devices',
      },
    );
  }

  async getCurrentPlayback(
    userId: string,
  ): Promise<SpotifyPlayback | null> {
    return this.spotifyRequest<SpotifyPlayback | null>(
      userId,
      {
        method: 'GET',
        url: '/me/player',
      },
    );
  }

  async getTrackMetadata(
    userId: string,
    spotifyTrackId: string,
  ): Promise<SpotifyTrackMetadata> {
    const track = await this.spotifyRequest<SpotifyTrack>(
      userId,
      {
        method: 'GET',
        url: `/tracks/${encodeURIComponent(spotifyTrackId)}`,
      },
    );

    if (
      !track.id ||
      !track.uri ||
      !track.name ||
      !Array.isArray(track.artists) ||
      track.artists.length === 0 ||
      !track.album?.name ||
      typeof track.duration_ms !== 'number'
    ) {
      throw new BadGatewayException(
        'No se pudo obtener la informacion de Spotify.',
      );
    }

    return {
      spotifyTrackId: track.id,
      uri: track.uri,
      name: track.name,
      artists: track.artists.map((artist) => artist.name),
      albumName: track.album.name,
      imageUrl: track.album.images[0]?.url ?? null,
      durationMs: track.duration_ms,
    };
  }

  async transferPlayback(
    userId: string,
    dto: TransferPlaybackDto,
  ): Promise<void> {
    await this.spotifyRequest<void>(userId, {
      method: 'PUT',
      url: '/me/player',
      data: {
        device_ids: [dto.deviceId],
        play: dto.play ?? false,
      },
    });
  }

  async play(
    userId: string,
    dto: PlayTrackDto,
  ): Promise<void> {
    const params = new URLSearchParams();

    if (dto.deviceId) {
      params.set('device_id', dto.deviceId);
    }

    const body = dto.trackUri
      ? {
          uris: [dto.trackUri],
          position_ms: dto.positionMs ?? 0,
        }
      : undefined;

    await this.spotifyRequest<void>(userId, {
      method: 'PUT',
      url: this.withQuery('/me/player/play', params),
      data: body,
    });
  }

  async pause(
    userId: string,
    deviceId?: string,
  ): Promise<void> {
    const params = new URLSearchParams();

    if (deviceId) {
      params.set('device_id', deviceId);
    }

    await this.spotifyRequest<void>(userId, {
      method: 'PUT',
      url: this.withQuery('/me/player/pause', params),
    });
  }

  async seek(
    userId: string,
    dto: SeekPlaybackDto,
  ): Promise<void> {
    const params = new URLSearchParams({
      position_ms: String(dto.positionMs),
    });

    if (dto.deviceId) {
      params.set('device_id', dto.deviceId);
    }

    await this.spotifyRequest<void>(userId, {
      method: 'PUT',
      url: this.withQuery('/me/player/seek', params),
    });
  }

  async setVolume(
    userId: string,
    dto: VolumeDto,
  ): Promise<void> {
    const params = new URLSearchParams({
      volume_percent: String(dto.volumePercent),
    });

    if (dto.deviceId) {
      params.set('device_id', dto.deviceId);
    }

    await this.spotifyRequest<void>(userId, {
      method: 'PUT',
      url: this.withQuery('/me/player/volume', params),
    });
  }

  async next(
    userId: string,
    deviceId?: string,
  ): Promise<void> {
    await this.skip(userId, '/me/player/next', deviceId);
  }

  async previous(
    userId: string,
    deviceId?: string,
  ): Promise<void> {
    await this.skip(userId, '/me/player/previous', deviceId);
  }

  private async skip(
    userId: string,
    endpoint: string,
    deviceId?: string,
  ): Promise<void> {
    const params = new URLSearchParams();

    if (deviceId) {
      params.set('device_id', deviceId);
    }

    await this.spotifyRequest<void>(userId, {
      method: 'POST',
      url: this.withQuery(endpoint, params),
    });
  }

  private async spotifyRequest<TResponse>(
    userId: string,
    config: AxiosRequestConfig,
  ): Promise<TResponse> {
    const credentials =
      await this.getValidSpotifyCredentials(userId);

    try {
      const response = await firstValueFrom(
        this.httpService.request<TResponse>({
          baseURL: 'https://api.spotify.com/v1',
          ...config,
          headers: {
            ...config.headers,
            Authorization: `Bearer ${credentials.accessToken}`,
          },
        }),
      );

      return response.data;
    } catch (error) {
      this.throwSpotifyException(error, config.url);
    }
  }

  private async getValidSpotifyCredentials(
    userId: string,
  ): Promise<{ accessToken: string; expiresAt: Date }> {
    const user =
      await this.usersService.findByIdWithSpotifyCredentials(
        userId,
      );

    if (!user) {
      throw new NotFoundException(
        'El usuario autenticado no existe.',
      );
    }

    if (!user.refreshToken && !user.accessToken) {
      throw new UnauthorizedException(
        'No hay credenciales de Spotify para este usuario.',
      );
    }

    const expiresAt = user.tokenExpiresAt;
    const accessToken = user.accessToken;

    if (
      accessToken &&
      expiresAt &&
      expiresAt.getTime() - Date.now() >
        this.tokenRefreshWindowMs
    ) {
      return { accessToken, expiresAt };
    }

    if (!user.refreshToken) {
      throw new UnauthorizedException(
        'La sesion de Spotify expiro. Inicia sesion nuevamente.',
      );
    }

    const refreshed = await this.refreshSpotifyToken(
      user.refreshToken,
    );

    const refreshedExpiresAt = new Date(
      Date.now() + refreshed.expires_in * 1000,
    );

    await this.usersService.updateSpotifyTokens(
      user.id,
      refreshed.access_token,
      refreshed.refresh_token ?? user.refreshToken,
      refreshedExpiresAt,
    );

    return {
      accessToken: refreshed.access_token,
      expiresAt: refreshedExpiresAt,
    };
  }

  private async refreshSpotifyToken(
    refreshToken: string,
  ): Promise<SpotifyTokenResponse> {
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id:
        this.configService.getOrThrow<string>(
          'SPOTIFY_CLIENT_ID',
        ),
      client_secret:
        this.configService.getOrThrow<string>(
          'SPOTIFY_CLIENT_SECRET',
        ),
    });

    try {
      const response = await firstValueFrom(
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

      return response.data;
    } catch {
      throw new UnauthorizedException(
        'No fue posible renovar la sesion de Spotify.',
      );
    }
  }

  private withQuery(
    endpoint: string,
    params: URLSearchParams,
  ): string {
    const query = params.toString();

    return query ? `${endpoint}?${query}` : endpoint;
  }

  private throwSpotifyException(
    error: unknown,
    url?: string,
  ): never {
    if (!isAxiosError(error)) {
      throw new BadGatewayException(
        'Spotify no respondio correctamente.',
      );
    }

    const axiosError = error as AxiosError;
    const status = axiosError.response?.status;

    if (status === 401) {
      throw new UnauthorizedException(
        'Spotify rechazo la sesion actual.',
      );
    }

    if (status === 403) {
      throw new ForbiddenException(
        'La cuenta de Spotify no permite esta accion. Verifica que sea compatible con Premium y Web Playback SDK.',
      );
    }

    if (status === 404) {
      throw new NotFoundException(
        url?.startsWith('/tracks/')
          ? 'La cancion no existe.'
          : 'Spotify no encontro un dispositivo activo para esta accion.',
      );
    }

    if (status === 429) {
      throw new ServiceUnavailableException(
        'Spotify limito temporalmente las solicitudes. Intenta de nuevo en unos segundos.',
      );
    }

    throw new BadGatewayException(
      'No fue posible completar la accion en Spotify.',
    );
  }
}
