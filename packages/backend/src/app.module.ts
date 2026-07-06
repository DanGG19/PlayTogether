import { Module } from '@nestjs/common';
import {
  ConfigModule,
  ConfigService,
} from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from './auth/auth.module';
import { RoomsModule } from './rooms/rooms.module';
import { User } from './users/user.entity';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (
        configService: ConfigService,
      ) => ({
        type: 'postgres',
        url: configService.getOrThrow<string>(
          'DATABASE_URL',
        ),
        synchronize:
          configService.get<string>('NODE_ENV') !==
          'production',
        entities: [User],
      }),
    }),

    UsersModule,
    AuthModule,
    RoomsModule,
  ],
})
export class AppModule {}