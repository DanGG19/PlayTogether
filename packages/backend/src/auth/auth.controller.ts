import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import {
  CookieOptions,
  Request,
  Response,
} from 'express';

import { AuthCodeService } from './auth-code.service';
import { AuthService } from './auth.service';
import { ExchangeAuthCodeDto } from './dto/exchange-auth-code.dto';
import { JwtAuthGuard } from './guards/jwt.guard';
import { AuthenticatedRequest } from './interfaces/authenticated-request.interface';

const SPOTIFY_STATE_COOKIE =
  'music_room_spotify_oauth_state';

const SPOTIFY_STATE_DURATION_MS =
  10 * 60 * 1000;

interface SpotifyCallbackRequest extends Request {
  cookies: Record<string, string | undefined>;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authCodeService: AuthCodeService,
    private readonly configService: ConfigService,
  ) {}

  @Get('spotify/login')
  spotifyLogin(@Res() res: Response): void {
    const clientId =
      this.configService.getOrThrow<string>(
        'SPOTIFY_CLIENT_ID',
      );

    const redirectUri =
      this.configService.getOrThrow<string>(
        'SPOTIFY_REDIRECT_URI',
      );

    const state = randomBytes(32).toString('hex');

    res.cookie(
      SPOTIFY_STATE_COOKIE,
      state,
      {
        ...this.getStateCookieOptions(),
        maxAge: SPOTIFY_STATE_DURATION_MS,
      },
    );

    const scope = [
      'streaming',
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
      state,
    });

    res.redirect(
      `https://accounts.spotify.com/authorize?${params.toString()}`,
    );
  }

  @Get('spotify/callback')
  async spotifyCallback(
    @Query('code') code: string | undefined,
    @Query('error') spotifyError: string | undefined,
    @Query('state') receivedState: string | undefined,
    @Req() req: SpotifyCallbackRequest,
    @Res() res: Response,
  ): Promise<void> {
    const storedState =
      req.cookies[SPOTIFY_STATE_COOKIE];

    res.clearCookie(
      SPOTIFY_STATE_COOKIE,
      this.getStateCookieOptions(),
    );

    if (
      !this.isValidState(
        receivedState,
        storedState,
      )
    ) {
      throw new BadRequestException(
        'El estado de autenticacion de Spotify no es valido o expiro.',
      );
    }

    if (spotifyError) {
      throw new BadRequestException(
        `Spotify rechazo la autorizacion: ${spotifyError}`,
      );
    }

    if (!code) {
      throw new BadRequestException(
        'Spotify no devolvio el codigo de autorizacion.',
      );
    }

    const result =
      await this.authService.handleSpotifyCallback(code);

    const frontendUrl =
      this.configService.getOrThrow<string>(
        'CORS_ORIGIN',
      );

    const temporaryCode =
      this.authCodeService.createCode(result.accessToken);

    res.redirect(
      `${frontendUrl}/auth/callback?code=${encodeURIComponent(temporaryCode)}`,
    );
  }

  @Post('exchange')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  exchangeAuthCode(@Body() body: ExchangeAuthCodeDto): {
    accessToken: string;
  } {
    return {
      accessToken: this.authCodeService.consumeCode(body.code),
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getCurrentUser(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.authService.getUserById(
      req.user.userId,
    );
  }

  private getStateCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure:
        this.configService.get<string>(
          'NODE_ENV',
        ) === 'production',
      path: '/auth/spotify/callback',
    };
  }

  private isValidState(
    receivedState: string | undefined,
    storedState: string | undefined,
  ): boolean {
    if (!receivedState || !storedState) {
      return false;
    }

    const receivedBuffer =
      Buffer.from(receivedState);

    const storedBuffer =
      Buffer.from(storedState);

    if (
      receivedBuffer.length !==
      storedBuffer.length
    ) {
      return false;
    }

    return timingSafeEqual(
      receivedBuffer,
      storedBuffer,
    );
  }
}
