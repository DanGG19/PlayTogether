import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';

import {
  RoomsGateway,
  roomsGatewayOptions,
} from '../src/rooms/rooms.gateway';
import { RoomsService } from '../src/rooms/rooms.service';
import { parseCorsOrigins } from '../src/config/cors';
import { createSocketIoServerOptions } from '../src/config/socket-io.adapter';

function createGatewayTestContext() {
  const roomsService = new RoomsService();
  const gateway = new RoomsGateway(
    roomsService,
    {} as JwtService,
  );
  const roomEmit = vi.fn();
  const serverEmit = vi.fn();

  gateway.server = {
    to: vi.fn(() => ({ emit: roomEmit })),
    emit: serverEmit,
  } as never;

  return {
    gateway,
    roomsService,
    roomEmit,
    serverEmit,
  };
}

function createClient(userId: string): Socket {
  return {
    id: `${userId}-socket`,
    data: {
      userId,
      joinedRooms: new Set<string>(),
    },
    join: vi.fn().mockResolvedValue(undefined),
    leave: vi.fn().mockResolvedValue(undefined),
    emit: vi.fn(),
  } as unknown as Socket;
}

describe('RoomsGateway', () => {
  it('configura explicitamente el namespace /rooms y los transportes esperados', () => {
    expect(roomsGatewayOptions).toEqual({
      namespace: '/rooms',
      transports: ['websocket', 'polling'],
    });
  });

  it('acepta origenes autorizados desde CORS_ORIGIN separado por comas', () => {
    const origins = parseCorsOrigins(
      'https://frontend.example.com, http://localhost:3000',
    );
    const options = createSocketIoServerOptions(
      undefined,
      origins,
    );

    expect(origins).toContain(
      'https://frontend.example.com',
    );
    expect(options.cors).toEqual({
      origin: [
        'https://frontend.example.com',
        'http://localhost:3000',
      ],
      credentials: true,
    });
  });

  it('crea una sala y une el socket del host al roomId interno', async () => {
    const { gateway, serverEmit } =
      createGatewayTestContext();
    const hostClient = createClient('host');

    await gateway.handleCreateRoom(hostClient, {
      name: 'Sala',
    });

    const createdRoom = vi.mocked(
      hostClient.emit,
    ).mock.calls.find(
      ([eventName]) => eventName === 'room-created',
    )?.[1];

    expect(createdRoom).toMatchObject({
      name: 'Sala',
      hostId: 'host',
      participants: ['host'],
    });
    expect(createdRoom.roomCode).toMatch(
      /^[A-Z2-9]{6}$/,
    );
    expect(hostClient.join).toHaveBeenCalledWith(
      createdRoom.id,
    );
    expect(serverEmit).toHaveBeenCalledWith(
      'rooms-updated',
      [createdRoom],
    );
  });

  it('une a un invitado con codigo valido y emite participantes actualizados', async () => {
    const {
      gateway,
      roomsService,
      roomEmit,
      serverEmit,
    } = createGatewayTestContext();
    const room = await roomsService.createRoom(
      'host',
      'Sala',
    );
    const guestClient = createClient('guest');

    await gateway.handleJoinRoom(guestClient, {
      roomCode: room.roomCode,
    });

    expect(guestClient.join).toHaveBeenCalledWith(
      room.id,
    );
    expect(guestClient.emit).toHaveBeenCalledWith(
      'room-joined',
      expect.objectContaining({
        id: room.id,
        participants: ['host', 'guest'],
      }),
    );
    expect(roomEmit).toHaveBeenCalledWith(
      'room-updated',
      expect.objectContaining({
        id: room.id,
        participants: ['host', 'guest'],
      }),
    );
    expect(serverEmit).toHaveBeenCalledWith(
      'rooms-updated',
      [
        expect.objectContaining({
          id: room.id,
          participants: ['host', 'guest'],
        }),
      ],
    );
  });

  it('actualiza participantes cuando un invitado sale de la sala', async () => {
    const { gateway, roomsService, roomEmit } =
      createGatewayTestContext();
    const room = await roomsService.createRoom(
      'host',
      'Sala',
    );
    await roomsService.joinRoom(room.roomCode, 'guest');
    const guestClient = createClient('guest');
    guestClient.data.joinedRooms.add(room.id);

    await gateway.handleLeaveRoom(guestClient, {
      roomId: room.id,
    });

    expect(guestClient.leave).toHaveBeenCalledWith(
      room.id,
    );
    expect(roomEmit).toHaveBeenCalledWith(
      'room-updated',
      expect.objectContaining({
        id: room.id,
        members: ['host', 'guest'],
        connectedUserIds: ['host'],
      }),
    );
  });

  it('ignora silenciosamente sync-playback cuando llega dentro del rate limit', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-07T12:00:00.000Z'));

    const roomsService = new RoomsService();
    const room = await roomsService.createRoom(
      'host',
      'Sala',
    );
    const gateway = new RoomsGateway(
      roomsService,
      {} as JwtService,
    );
    const emit = vi.fn();
    gateway.server = {
      to: () => ({ emit }),
      emit,
    } as never;
    const client = {
      data: {
        userId: 'host',
        joinedRooms: new Set<string>([room.id]),
      },
    } as Socket;
    const payload = {
      roomId: room.id,
      trackUri: 'spotify:track:abc',
      isPlaying: true,
      position: 1000,
    };

    gateway.handleSyncPlayback(client, payload);
    gateway.handleSyncPlayback(client, payload);

    expect(emit).toHaveBeenCalledTimes(4);
    expect(() =>
      gateway.handleSyncPlayback(client, payload),
    ).not.toThrow();

    vi.useRealTimers();
  });
});
