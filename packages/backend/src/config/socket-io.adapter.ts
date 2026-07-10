import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';

export function createSocketIoServerOptions(
  options: Partial<ServerOptions> | undefined,
  corsOrigins: string[],
): Partial<ServerOptions> {
  return Object.assign({}, options ?? {}, {
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  });
}

export class CorsSocketIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly corsOrigins: string[],
  ) {
    super(app);
  }

  override createIOServer(
    port: number,
    options?: Partial<ServerOptions>,
  ): unknown {
    return super.createIOServer(
      port,
      createSocketIoServerOptions(
        options,
        this.corsOrigins,
      ),
    );
  }
}
