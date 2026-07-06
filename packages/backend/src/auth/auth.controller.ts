import {
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';

import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
  };
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Get('spotify/login')
  spotifyLogin(@Res() res: Response): void {
    const clientId =
      this.configService.getOrThrow<string>('SPOTIFY_CLIENT_ID');

    const redirectUri =
      this.configService.getOrThrow<string>('SPOTIFY_REDIRECT_URI');

    const scope = [
      'user-read-private',
      'user-read-email',
      'user-modify-playback-state',
      'user-read-playback-state',
      'user-read-currently-playing',
      'playlist-read-private',
    ].join(' ');

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      scope,
      redirect_uri: redirectUri,
    });

    const authUrl =
      `https://accounts.spotify.com/authorize?${params.toString()}`;

    res.redirect(authUrl);
  }

  @Get('spotify/callback')
  async spotifyCallback(
    @Query('code') code: string | undefined,
    @Query('error') spotifyError: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    if (spotifyError) {
      throw new BadRequestException(
        `Spotify rechazó la autorización: ${spotifyError}`,
      );
    }

    if (!code) {
      throw new BadRequestException(
        'Spotify no devolvió el código de autorización.',
      );
    }

    const result =
      await this.authService.handleSpotifyCallback(code);

    const frontendUrl =
      this.configService.getOrThrow<string>('CORS_ORIGIN');

    const token = encodeURIComponent(result.accessToken);

    res.redirect(
      `${frontendUrl}/auth/callback?token=${token}`,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getCurrentUser(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.authService.getUserById(req.user.userId);
  }as
}