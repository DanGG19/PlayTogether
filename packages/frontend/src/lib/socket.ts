'use client';

import {
  io,
  type Socket,
} from 'socket.io-client';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@/types/room';

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ??
  'http://127.0.0.1:3001'
).replace(/\/$/, '');

const ROOMS_NAMESPACE = `${API_URL}/rooms`;

export const roomSocket: Socket<
  ServerToClientEvents,
  ClientToServerEvents
> = io(ROOMS_NAMESPACE, {
  autoConnect: false,
  withCredentials: true,
});

interface SocketCredentials {
  token: string;
  userId: string;
}

export function connectRoomSocket(
  token: string,
  userId: string,
): void {
  const credentials: SocketCredentials = {
    token,
    userId,
  };

  roomSocket.auth = credentials;

  if (!roomSocket.connected) {
    roomSocket.connect();
  }
}

export function disconnectRoomSocket(): void {
  if (roomSocket.connected) {
    roomSocket.disconnect();
  }

  roomSocket.auth = {};
}