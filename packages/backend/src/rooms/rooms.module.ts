import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SpotifyModule } from '../spotify/spotify.module';
import { UsersModule } from '../users/users.module';
import { ROOM_ENTITIES } from './entities';
import { RoomStateMapper } from './room-state.mapper';
import { RoomsGateway } from './rooms.gateway';
import { RoomsPersistenceService } from './rooms-persistence.service';
import { RoomsService } from './rooms.service';

@Module({
  imports: [
    TypeOrmModule.forFeature(ROOM_ENTITIES),
    SpotifyModule,
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  providers: [
    RoomStateMapper,
    RoomsPersistenceService,
    RoomsService,
    RoomsGateway,
  ],
  exports: [
    RoomsService,
  ],
})
export class RoomsModule {}
