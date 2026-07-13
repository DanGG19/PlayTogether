import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';

import { UsersModule } from '../users/users.module';
import { SpotifyController } from './spotify.controller';
import { SpotifyService } from './spotify.service';

@Module({
  imports: [HttpModule, UsersModule],
  controllers: [SpotifyController],
  providers: [SpotifyService],
  exports: [SpotifyService],
})
export class SpotifyModule {}
