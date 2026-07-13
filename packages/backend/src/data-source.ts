import 'reflect-metadata';
import 'dotenv/config';

import { DataSource } from 'typeorm';

import { ROOM_ENTITIES } from './rooms/entities';
import { User } from './users/user.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: true,
  entities: [User, ...ROOM_ENTITIES],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  subscribers: [],
});