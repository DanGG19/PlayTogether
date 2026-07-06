import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { firstValueFrom } from 'rxjs';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  constructor(
    private httpService: HttpService,
    private configService: ConfigService,
    private jwtService: JwtService,
    private usersService: UsersService,
  ) {}

  async handleSpotifyCallback(code: string) {
    // 1. Construir parámetros para el intercambio de tokens
    const params = new URLSearchParams();
    params.append('grant_type', 'authorization_code');
    params.append('code', code);
    params.append('redirect_uri', this.configService.get<string>('SPOTIFY_REDIRECT_URI') || '');
    params.append('client_id', this.configService.get<string>('SPOTIFY_CLIENT_ID') || '');
    params.append('client_secret', this.configService.get<string>('SPOTIFY_CLIENT_SECRET') || '');

    const tokenResponse = await firstValueFrom(
      this.httpService.post(
        'https://accounts.spotify.com/api/token',
        params.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      ),
    );

    const { access_token, refresh_token, expires_in } = tokenResponse.data;

    // 2. Obtener perfil de Spotify
    const profileResponse = await firstValueFrom(
      this.httpService.get('https://api.spotify.com/v1/me', {
        headers: { Authorization: `Bearer ${access_token}` },
      }),
    );

    const spotifyProfile = profileResponse.data;

    // 3. Guardar o actualizar usuario en DB
    const user = await this.usersService.upsertFromSpotify(
      spotifyProfile,
      access_token,
      refresh_token,
      expires_in,
    );

    // 4. Generar JWT propio
    const payload = {
      sub: user.id,
      spotifyId: user.spotifyId,
      isPremium: user.product === 'premium',
    };
    const jwt = this.jwtService.sign(payload);

    return { accessToken: jwt, user };
  }

  async getUserById(id: string) {
    return this.usersService.findById(id);
  }
}