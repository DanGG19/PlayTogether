import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const socketMock = vi.hoisted(() => ({
  socket: {
    auth: {} as Record<string, unknown>,
    connected: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
  },
  io: vi.fn(),
}));

vi.mock('socket.io-client', () => ({
  io: socketMock.io,
}));

async function importSocketModule() {
  vi.resetModules();
  socketMock.io.mockReturnValue(socketMock.socket);

  return import('../src/lib/socket');
}

describe('room socket client', () => {
  beforeEach(() => {
    socketMock.socket.auth = {};
    socketMock.socket.connected = false;
    socketMock.socket.connect.mockClear();
    socketMock.socket.disconnect.mockClear();
    socketMock.io.mockReset();
    delete process.env.NEXT_PUBLIC_API_URL;
    delete process.env.NEXT_PUBLIC_WS_URL;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('construye el namespace /rooms desde NEXT_PUBLIC_WS_URL', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_WS_URL',
      'https://backend.example.com/',
    );

    const { getRoomsNamespaceUrl } =
      await importSocketModule();

    expect(getRoomsNamespaceUrl()).toBe(
      'https://backend.example.com/rooms',
    );
    expect(socketMock.io).toHaveBeenCalledWith(
      'https://backend.example.com/rooms',
      {
        autoConnect: false,
        withCredentials: true,
        transports: ['websocket', 'polling'],
      },
    );
  });

  it('no duplica el namespace si NEXT_PUBLIC_WS_URL ya incluye /rooms', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_WS_URL',
      'https://backend.example.com/rooms',
    );

    const { getRoomsNamespaceUrl } =
      await importSocketModule();

    expect(getRoomsNamespaceUrl()).toBe(
      'https://backend.example.com/rooms',
    );
  });

  it('envia el JWT por auth.token al conectar', async () => {
    vi.stubEnv(
      'NEXT_PUBLIC_WS_URL',
      'https://backend.example.com',
    );

    const { connectRoomSocket } =
      await importSocketModule();

    connectRoomSocket('music-room-jwt');

    expect(socketMock.socket.auth).toEqual({
      token: 'music-room-jwt',
    });
    expect(
      socketMock.socket.connect,
    ).toHaveBeenCalledTimes(1);
  });

  it('falla claramente si NEXT_PUBLIC_WS_URL no esta configurada', async () => {
    await expect(importSocketModule()).rejects.toThrow(
      'NEXT_PUBLIC_WS_URL debe estar configurada',
    );
  });
});
