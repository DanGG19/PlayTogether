import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt.guard';
import { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface';
import { PlayTrackDto } from './dto/play-track.dto';
import { SeekPlaybackDto } from './dto/seek-playback.dto';
import { TransferPlaybackDto } from './dto/transfer-playback.dto';
import { VolumeDto } from './dto/volume.dto';
import { SpotifyService } from './spotify.service';

@Controller('spotify')
@UseGuards(JwtAuthGuard)
export class SpotifyController {
  constructor(
    private readonly spotifyService: SpotifyService,
  ) {}

  @Get('token')
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  getToken(@Req() req: AuthenticatedRequest) {
    return this.spotifyService.getTokenForWebPlayback(
      req.user.userId,
    );
  }

  @Get('player/devices')
  getDevices(@Req() req: AuthenticatedRequest) {
    return this.spotifyService.getDevices(req.user.userId);
  }

  @Get('player/state')
  getCurrentPlayback(@Req() req: AuthenticatedRequest) {
    return this.spotifyService.getCurrentPlayback(
      req.user.userId,
    );
  }

  @Put('player/transfer')
  transferPlayback(
    @Req() req: AuthenticatedRequest,
    @Body() body: TransferPlaybackDto,
  ) {
    return this.spotifyService.transferPlayback(
      req.user.userId,
      body,
    );
  }

  @Put('player/play')
  play(
    @Req() req: AuthenticatedRequest,
    @Body() body: PlayTrackDto,
  ) {
    return this.spotifyService.play(req.user.userId, body);
  }

  @Put('player/pause')
  pause(
    @Req() req: AuthenticatedRequest,
    @Query('deviceId') deviceId?: string,
  ) {
    return this.spotifyService.pause(
      req.user.userId,
      deviceId,
    );
  }

  @Put('player/seek')
  seek(
    @Req() req: AuthenticatedRequest,
    @Body() body: SeekPlaybackDto,
  ) {
    return this.spotifyService.seek(req.user.userId, body);
  }

  @Put('player/volume')
  setVolume(
    @Req() req: AuthenticatedRequest,
    @Body() body: VolumeDto,
  ) {
    return this.spotifyService.setVolume(
      req.user.userId,
      body,
    );
  }

  @Post('player/next')
  next(
    @Req() req: AuthenticatedRequest,
    @Query('deviceId') deviceId?: string,
  ) {
    return this.spotifyService.next(
      req.user.userId,
      deviceId,
    );
  }

  @Post('player/previous')
  previous(
    @Req() req: AuthenticatedRequest,
    @Query('deviceId') deviceId?: string,
  ) {
    return this.spotifyService.previous(
      req.user.userId,
      deviceId,
    );
  }
}
