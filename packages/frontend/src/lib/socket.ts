'use client';

import {
  io,
  type Socket,
} from 'socket.io-client';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@/types/room';

const ROOMS_NAMESPACE = '/rooms';

function getRequiredPublicUrl(
  envName: string,
  value: string | undefined,
): string {
  if (!value?.trim()) {
    throw new Error(
      `${envName} debe estar configurada para conectar a Music Room.`,
    );
  }

  return value.trim().replace(/\/$/, '');
}

const WS_URL = getRequiredPublicUrl(
  'NEXT_PUBLIC_WS_URL',
  process.env.NEXT_PUBLIC_WS_URL,
);

export function getSocketServerUrl(): string {
  return WS_URL;
}

export function getRoomsNamespaceUrl(): string {
  const socketServerUrl = getSocketServerUrl();

  return socketServerUrl.endsWith(ROOMS_NAMESPACE)
    ? socketServerUrl
    : `${socketServerUrl}${ROOMS_NAMESPACE}`;
}

export const roomSocket: Socket<
  ServerToClientEvents,
  ClientToServerEvents
> = io(getRoomsNamespaceUrl(), {
  autoConnect: false,
  withCredentials: true,
  transports: ['websocket', 'polling'],
});

interface SocketCredentials {
  token: string;
}

export function connectRoomSocket(token: string): void {
  if (!token) {
    return;
  }

  const credentials: SocketCredentials = {
    token,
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
