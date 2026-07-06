'use client';

import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  connectRoomSocket,
  disconnectRoomSocket,
  roomSocket,
} from '@/lib/socket';
import { useAuthStore } from '@/store/authStore';

import type {
  PlaybackState,
  Room,
  RoomDeletedPayload,
  SocketException,
} from '@/types/room';

function getSocketErrorMessage(
  error: SocketException,
): string {
  if (Array.isArray(error.message)) {
    return error.message.join(', ');
  }

  return (
    error.message ??
    error.error ??
    'Ocurrió un error en la conexión con la sala.'
  );
}

function updateRoomList(
  rooms: Room[],
  updatedRoom: Room,
): Room[] {
  const roomExists = rooms.some(
    (room) => room.id === updatedRoom.id,
  );

  if (!roomExists) {
    return [...rooms, updatedRoom];
  }

  return rooms.map((room) =>
    room.id === updatedRoom.id
      ? updatedRoom
      : room,
  );
}

export function useRoom() {
  const userId = useAuthStore(
    (state) => state.user?.id,
  );

  const token = useAuthStore(
    (state) => state.token,
  );

  const [currentRoom, setCurrentRoom] =
    useState<Room | null>(null);

  const [rooms, setRooms] = useState<Room[]>([]);

  const [isConnected, setIsConnected] =
    useState(roomSocket.connected);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    if (!userId || !token) {
      disconnectRoomSocket();
      setIsConnected(false);
      setCurrentRoom(null);
      return;
    }

    function handleConnect(): void {
      setIsConnected(true);
      setError(null);
    }

    function handleDisconnect(): void {
      setIsConnected(false);
    }

    function handleConnectError(
      connectionError: Error,
    ): void {
      setIsConnected(false);
      setError(connectionError.message);
    }

    function handleRoomsUpdated(
      updatedRooms: Room[],
    ): void {
      setRooms(updatedRooms);
    }

    function handleRoomCreated(room: Room): void {
      setCurrentRoom(room);

      setRooms((previousRooms) =>
        updateRoomList(previousRooms, room),
      );
    }

    function handleRoomJoined(room: Room): void {
      setCurrentRoom(room);

      setRooms((previousRooms) =>
        updateRoomList(previousRooms, room),
      );
    }

    function handleRoomUpdated(room: Room): void {
      setCurrentRoom((previousRoom) =>
        previousRoom?.id === room.id
          ? room
          : previousRoom,
      );

      setRooms((previousRooms) =>
        updateRoomList(previousRooms, room),
      );
    }

    function handleRoomDeleted({
      roomId,
    }: RoomDeletedPayload): void {
      setRooms((previousRooms) =>
        previousRooms.filter(
          (room) => room.id !== roomId,
        ),
      );

      setCurrentRoom((previousRoom) =>
        previousRoom?.id === roomId
          ? null
          : previousRoom,
      );
    }

    function handlePlaybackState(
      playbackState: PlaybackState,
    ): void {
      setCurrentRoom((previousRoom) => {
        if (
          !previousRoom ||
          previousRoom.id !== playbackState.roomId
        ) {
          return previousRoom;
        }

        return {
          ...previousRoom,
          isPlaying: playbackState.isPlaying,
          position: playbackState.position,
          currentTrack:
            playbackState.currentTrack,
        };
      });
    }

    function handleSocketException(
      socketError: SocketException,
    ): void {
      setError(
        getSocketErrorMessage(socketError),
      );
    }

    roomSocket.on('connect', handleConnect);
    roomSocket.on(
      'disconnect',
      handleDisconnect,
    );
    roomSocket.on(
      'connect_error',
      handleConnectError,
    );
    roomSocket.on(
      'rooms-updated',
      handleRoomsUpdated,
    );
    roomSocket.on(
      'room-created',
      handleRoomCreated,
    );
    roomSocket.on(
      'room-joined',
      handleRoomJoined,
    );
    roomSocket.on(
      'room-updated',
      handleRoomUpdated,
    );
    roomSocket.on(
      'room-deleted',
      handleRoomDeleted,
    );
    roomSocket.on(
      'playback-state',
      handlePlaybackState,
    );
    roomSocket.on(
      'exception',
      handleSocketException,
    );

    connectRoomSocket(token, userId);

    return () => {
      roomSocket.off(
        'connect',
        handleConnect,
      );
      roomSocket.off(
        'disconnect',
        handleDisconnect,
      );
      roomSocket.off(
        'connect_error',
        handleConnectError,
      );
      roomSocket.off(
        'rooms-updated',
        handleRoomsUpdated,
      );
      roomSocket.off(
        'room-created',
        handleRoomCreated,
      );
      roomSocket.off(
        'room-joined',
        handleRoomJoined,
      );
      roomSocket.off(
        'room-updated',
        handleRoomUpdated,
      );
      roomSocket.off(
        'room-deleted',
        handleRoomDeleted,
      );
      roomSocket.off(
        'playback-state',
        handlePlaybackState,
      );
      roomSocket.off(
        'exception',
        handleSocketException,
      );

      disconnectRoomSocket();
    };
  }, [token, userId]);

  const createRoom = useCallback(
    (name: string): void => {
      if (!userId) {
        setError(
          'No se encontró el usuario autenticado.',
        );
        return;
      }

      const normalizedName = name.trim();

      if (!normalizedName) {
        setError(
          'Debes ingresar un nombre para la sala.',
        );
        return;
      }

      setError(null);

      roomSocket.emit('create-room', {
        hostId: userId,
        name: normalizedName,
      });
    },
    [userId],
  );

  const joinRoom = useCallback(
    (roomId: string): void => {
      if (!userId) {
        setError(
          'No se encontró el usuario autenticado.',
        );
        return;
      }

      setError(null);

      roomSocket.emit('join-room', {
        roomId,
        userId,
      });
    },
    [userId],
  );

  const leaveRoom = useCallback((): void => {
    if (!currentRoom || !userId) {
      return;
    }

    roomSocket.emit('leave-room', {
      roomId: currentRoom.id,
      userId,
    });

    setCurrentRoom(null);
  }, [currentRoom, userId]);

  const addToQueue = useCallback(
    (trackUri: string): void => {
      if (!currentRoom) {
        return;
      }

      const normalizedTrackUri = trackUri.trim();

      if (!normalizedTrackUri) {
        setError(
          'Debes indicar una URI de Spotify.',
        );
        return;
      }

      roomSocket.emit('add-to-queue', {
        roomId: currentRoom.id,
        trackUri: normalizedTrackUri,
      });
    },
    [currentRoom],
  );

  const removeFromQueue = useCallback(
    (index: number): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('remove-from-queue', {
        roomId: currentRoom.id,
        index,
      });
    },
    [currentRoom],
  );

  const controlPlayback = useCallback(
    (
      isPlaying: boolean,
      position = 0,
      trackUri?: string,
    ): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('playback-control', {
        roomId: currentRoom.id,
        isPlaying,
        position,
        trackUri,
      });
    },
    [currentRoom],
  );

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  return {
    currentRoom,
    rooms,
    isConnected,
    error,
    createRoom,
    joinRoom,
    leaveRoom,
    addToQueue,
    removeFromQueue,
    controlPlayback,
    clearError,
  };
}