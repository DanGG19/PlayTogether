import { NestFactory } from '@nestjs/core';
import {
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module';
import { parseCorsOrigins } from './config/cors';
import { CorsSocketIoAdapter } from './config/socket-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');
  const port = configService.get<number>('PORT') ?? 3001;
  const corsOrigins = parseCorsOrigins(
    configService.get<string>('CORS_ORIGIN'),
  );

  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.useWebSocketAdapter(
    new CorsSocketIoAdapter(app, corsOrigins),
  );

  await app.listen(port);
  logger.log(`Backend disponible en http://localhost:${port}`);
}

void bootstrap();
