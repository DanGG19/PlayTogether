'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  connectRoomSocket,
  disconnectRoomSocket,
  roomSocket,
} from '@/lib/socket';
import {
  createReactionBurst,
  rememberProcessedId,
} from '@/lib/room-local-playback';
import { notify } from '@/lib/notify';
import { useAuthStore } from '@/store/authStore';

import type {
  AllowedReaction,
  ControlMode,
  ReactionBurst,
  ReactionBurstPayload,
  RoomChatMessage,
  PlaybackState,
  RemotePlaybackCommand,
  Room,
  RoomDeletedPayload,
  SocketException,
  SkipMode,
  SkipVoteState,
  TrackReactionState,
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
    'Ocurrio un error en la conexion con la sala.'
  );
}

interface SocketConnectionError extends Error {
  description?: unknown;
  context?: unknown;
}

function formatDiagnosticValue(
  value: unknown,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return String(value);
  }

  if (typeof value !== 'object') {
    return null;
  }

  const record = value as Record<string, unknown>;
  const diagnostics = [
    'status',
    'statusText',
    'readyState',
    'responseURL',
  ]
    .map((key) => {
      const fieldValue = record[key];

      return fieldValue === undefined
        ? null
        : `${key}: ${String(fieldValue)}`;
    })
    .filter((item): item is string => item !== null);

  const name =
    typeof record.name === 'string'
      ? record.name
      : value.constructor.name;

  return [name, ...diagnostics].join(' ');
}

function getSocketConnectionErrorMessage(
  error: SocketConnectionError,
): string {
  const details = [
    `mensaje: ${error.message}`,
    formatDiagnosticValue(error.description)
      ? `descripcion: ${formatDiagnosticValue(
          error.description,
        )}`
      : null,
    formatDiagnosticValue(error.context)
      ? `contexto: ${formatDiagnosticValue(
          error.context,
        )}`
      : null,
  ].filter((detail): detail is string => detail !== null);

  if (process.env.NODE_ENV === 'production') {
    return `No se pudo conectar con las salas. ${error.message}`;
  }

  return `No se pudo conectar con las salas (${details.join('; ')}).`;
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

  const [myRooms, setMyRooms] = useState<Room[]>([]);

  const [isConnected, setIsConnected] =
    useState(roomSocket.connected);

  const [error, setError] =
    useState<string | null>(null);

  const [lastPlaybackState, setLastPlaybackState] =
    useState<PlaybackState | null>(null);

  const [lastPlaybackCommand, setLastPlaybackCommand] =
    useState<RemotePlaybackCommand | null>(null);

  const [chatMessages, setChatMessages] = useState<
    RoomChatMessage[]
  >([]);

  const [reactionBursts, setReactionBursts] = useState<
    ReactionBurst[]
  >([]);

  const processedReactionBurstIdsRef = useRef<
    Set<string>
  >(new Set());

  const hasConnectedOnceRef = useRef(false);
  const previousSkipVoteRef = useRef<{
    locked: boolean;
    voteCount: number;
  } | null>(null);

  useEffect(() => {
    if (!token) {
      disconnectRoomSocket();
      queueMicrotask(() => {
        setIsConnected(false);
        setCurrentRoom(null);
        setChatMessages([]);
        setReactionBursts([]);
        processedReactionBurstIdsRef.current.clear();
      });
      return;
    }

    function handleConnect(): void {
      setIsConnected(true);
      setError(null);

      if (hasConnectedOnceRef.current) {
        notify.socketReconnected();
      } else {
        notify.socketConnected();
        hasConnectedOnceRef.current = true;
      }
    }

    function handleDisconnect(): void {
      setIsConnected(false);
      notify.socketDisconnected();
    }

    function handleConnectError(
      connectionError: Error,
    ): void {
      setIsConnected(false);

      const message = getSocketConnectionErrorMessage(
        connectionError as SocketConnectionError,
      );

      setError(message);

      if (/auth|token|401|403/i.test(connectionError.message)) {
        notify.authError(message);
      } else {
        notify.genericError(message);
      }
    }

    function handleRoomsUpdated(
      updatedRooms: Room[],
    ): void {
      setRooms(updatedRooms);
    }

    function handleMyRoomsUpdated(
      updatedRooms: Room[],
    ): void {
      setMyRooms(updatedRooms);
    }

    function handleRoomCreated(room: Room): void {
      setCurrentRoom(room);
      setRooms((previousRooms) =>
        updateRoomList(previousRooms, room),
      );
      notify.roomCreated(room.name);
    }

    function handleRoomJoined(room: Room): void {
      setCurrentRoom(room);
      setRooms((previousRooms) =>
        updateRoomList(previousRooms, room),
      );
      notify.roomJoined(room.name);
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
        previousRoom?.id === roomId ? null : previousRoom,
      );

      setChatMessages([]);
      setReactionBursts([]);
      processedReactionBurstIdsRef.current.clear();
    }

    function handlePlaybackState(
      playbackState: PlaybackState,
    ): void {
      setLastPlaybackState(playbackState);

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
          currentTrack: playbackState.track,
          playbackVersion:
            playbackState.playbackVersion,
          lastUpdated: playbackState.lastUpdated,
        };
      });
    }

    function handlePlaybackCommand(
      playbackCommand: RemotePlaybackCommand,
    ): void {
      setLastPlaybackCommand(playbackCommand);
    }

    function handlePlaybackPresenceUpdated(
      room: Room,
    ): void {
      handleRoomUpdated(room);
    }

    function handleSkipVoteUpdated(
      skipVote: SkipVoteState,
    ): void {
      const previous = previousSkipVoteRef.current;
      previousSkipVoteRef.current = {
        locked: skipVote.locked,
        voteCount: skipVote.votes.length,
      };

      if (skipVote.locked && !previous?.locked) {
        notify.skipVoteCompleted();
      } else if (
        skipVote.votes.length === 1 &&
        (!previous || previous.voteCount === 0)
      ) {
        notify.skipVoteStarted();
      }

      setCurrentRoom((previousRoom) =>
        previousRoom
          ? { ...previousRoom, skipVote }
          : previousRoom,
      );
    }

    function handleChatHistory(
      messages: RoomChatMessage[],
    ): void {
      setChatMessages(messages);
    }

    function handleChatMessage(
      message: RoomChatMessage,
    ): void {
      setChatMessages((previousMessages) => [
        ...previousMessages,
        message,
      ].slice(-100));
    }

    function handleReactionUpdated(
      reactionState: TrackReactionState,
    ): void {
      setCurrentRoom((previousRoom) =>
        previousRoom
          ? { ...previousRoom, reactionState }
          : previousRoom,
      );
    }

    function handleReactionBurst(
      burst: ReactionBurstPayload,
    ): void {
      if (
        !rememberProcessedId(
          processedReactionBurstIdsRef.current,
          burst.id,
          100,
        )
      ) {
        return;
      }

      setReactionBursts((previousBursts) => [
        ...previousBursts,
        createReactionBurst(burst),
      ].slice(-20));
    }

    function handleSocketException(
      socketError: SocketException,
    ): void {
      const message = getSocketErrorMessage(socketError);
      setError(message);

      if (/mensaje|rate|limite/i.test(message)) {
        notify.chatRateLimited(message);
      } else if (/spotify|url|uri|track/i.test(message)) {
        notify.invalidSpotifyUrl();
      } else {
        notify.genericError(message);
      }
    }

    roomSocket.on('connect', handleConnect);
    roomSocket.on('disconnect', handleDisconnect);
    roomSocket.on(
      'connect_error',
      handleConnectError,
    );
    roomSocket.on(
      'rooms-updated',
      handleRoomsUpdated,
    );
    roomSocket.on('rooms:list', handleMyRoomsUpdated);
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
      'playback:command',
      handlePlaybackCommand,
    );
    roomSocket.on(
      'playback:presence-updated',
      handlePlaybackPresenceUpdated,
    );
    roomSocket.on(
      'skip-vote:updated',
      handleSkipVoteUpdated,
    );
    roomSocket.on('chat:history', handleChatHistory);
    roomSocket.on('chat:message', handleChatMessage);
    roomSocket.on(
      'reaction:updated',
      handleReactionUpdated,
    );
    roomSocket.on(
      'reaction:burst',
      handleReactionBurst,
    );
    roomSocket.on(
      'exception',
      handleSocketException,
    );

    connectRoomSocket(token);

    return () => {
      roomSocket.off('connect', handleConnect);
      roomSocket.off('disconnect', handleDisconnect);
      roomSocket.off(
        'connect_error',
        handleConnectError,
      );
      roomSocket.off(
        'rooms-updated',
        handleRoomsUpdated,
      );
      roomSocket.off('rooms:list', handleMyRoomsUpdated);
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
        'playback:command',
        handlePlaybackCommand,
      );
      roomSocket.off(
        'playback:presence-updated',
        handlePlaybackPresenceUpdated,
      );
      roomSocket.off(
        'skip-vote:updated',
        handleSkipVoteUpdated,
      );
      roomSocket.off('chat:history', handleChatHistory);
      roomSocket.off('chat:message', handleChatMessage);
      roomSocket.off(
        'reaction:updated',
        handleReactionUpdated,
      );
      roomSocket.off(
        'reaction:burst',
        handleReactionBurst,
      );
      roomSocket.off(
        'exception',
        handleSocketException,
      );

      disconnectRoomSocket();
    };
  }, [token]);

  const createRoom = useCallback(
    (name: string): void => {
      const normalizedName = name.trim();

      if (!normalizedName) {
        const message =
          'Debes ingresar un nombre para la sala.';
        setError(message);
        notify.genericError(message);
        return;
      }

      setError(null);

      roomSocket.emit('create-room', {
        name: normalizedName,
      });
    },
    [],
  );

  const joinRoom = useCallback(
    (roomCode: string): void => {
      const normalizedRoomCode = roomCode
        .trim()
        .toUpperCase();

      if (!normalizedRoomCode) {
        setError('Codigo invalido.');
        notify.genericError('Codigo invalido.');
        return;
      }

      setError(null);

      roomSocket.emit('join-room', {
        roomCode: normalizedRoomCode,
      });
    },
    [],
  );

  const leaveRoom = useCallback((): void => {
    if (!currentRoom) {
      return;
    }

    roomSocket.emit('leave-room', {
      roomId: currentRoom.id,
    });

    setCurrentRoom(null);
    setChatMessages([]);
    setReactionBursts([]);
    processedReactionBurstIdsRef.current.clear();
    notify.roomLeft();
  }, [currentRoom]);

  const enterRoom = useCallback((roomId: string): void => {
    roomSocket.emit('room:enter', { roomId });
  }, []);

  const abandonRoom = useCallback(
    (roomId: string): void => {
      roomSocket.emit('room:abandon', { roomId });
    },
    [],
  );

  const archiveRoom = useCallback((): void => {
    if (!currentRoom) {
      return;
    }

    roomSocket.emit('room:archive', {
      roomId: currentRoom.id,
    });
    notify.roomArchived();
  }, [currentRoom]);

  const addToQueue = useCallback(
    (trackInput: string): void => {
      if (!currentRoom) {
        return;
      }

      const normalizedTrackInput = trackInput.trim();

      if (!normalizedTrackInput) {
        const message =
          'Debes indicar una cancion de Spotify.';
        setError(message);
        notify.trackError(message);
        return;
      }

      roomSocket.emit('queue:add', {
        roomId: currentRoom.id,
        trackInput: normalizedTrackInput,
      });
      notify.trackQueued();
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

  const syncPlayback = useCallback(
    (
      isPlaying: boolean,
      position = 0,
      trackUri: string | null = null,
    ): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('sync-playback', {
        roomId: currentRoom.id,
        trackUri,
        isPlaying,
        position,
      });
    },
    [currentRoom],
  );

  const addToPlaylist = useCallback(
    (trackInput: string): void => {
      if (!currentRoom) {
        return;
      }

      const normalizedTrackInput = trackInput.trim();

      if (!normalizedTrackInput) {
        const message =
          'Debes indicar una cancion de Spotify.';
        setError(message);
        notify.trackError(message);
        return;
      }

      roomSocket.emit('playlist:add', {
        roomId: currentRoom.id,
        trackInput: normalizedTrackInput,
      });
      notify.trackAddedToPlaylist();
    },
    [currentRoom],
  );

  const removeFromPlaylist = useCallback(
    (trackId: string): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('playlist:remove', {
        roomId: currentRoom.id,
        trackId,
      });
    },
    [currentRoom],
  );

  const addPlaylistTrackToQueue = useCallback(
    (trackId: string): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('playlist:add-to-queue', {
        roomId: currentRoom.id,
        trackId,
      });
    },
    [currentRoom],
  );

  const addPlaylistToQueue = useCallback((): void => {
    if (!currentRoom) {
      return;
    }

    roomSocket.emit('playlist:add-all-to-queue', {
      roomId: currentRoom.id,
    });
  }, [currentRoom]);

  const clearQueue = useCallback((): void => {
    if (!currentRoom) {
      return;
    }

    roomSocket.emit('queue:clear', {
      roomId: currentRoom.id,
    });
  }, [currentRoom]);

  const sendPlaybackCommand = useCallback(
    (
      action: 'play' | 'pause' | 'seek' | 'next' | 'previous',
      position?: number,
    ): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('playback:command', {
        roomId: currentRoom.id,
        action,
        position,
      });
    },
    [currentRoom],
  );

  const notifyTrackEnded = useCallback(
    (
      spotifyTrackId: string,
      playbackVersion: number,
    ): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('track:ended', {
        roomId: currentRoom.id,
        spotifyTrackId,
        playbackVersion,
      });
    },
    [currentRoom],
  );

  const setControlMode = useCallback(
    (controlMode: ControlMode): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('room:set-control-mode', {
        roomId: currentRoom.id,
        controlMode,
      });
      notify.controlModeChanged(controlMode);
    },
    [currentRoom],
  );

  const setSkipMode = useCallback(
    (skipMode: SkipMode): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('room:set-skip-mode', {
        roomId: currentRoom.id,
        skipMode,
      });
      notify.skipModeChanged(skipMode);
    },
    [currentRoom],
  );

  const updatePlaybackPresence = useCallback(
    (
      playerReady: boolean,
      followingRoomPlayback: boolean,
      synchronizedPlaybackVersion: number | null,
    ): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('playback:presence', {
        roomId: currentRoom.id,
        playerReady,
        followingRoomPlayback,
        synchronizedPlaybackVersion,
      });
    },
    [currentRoom],
  );

  const toggleSkipVote = useCallback((): void => {
    if (!currentRoom?.currentTrack) {
      const message = 'No hay ninguna cancion activa.';
      setError(message);
      notify.genericError(message);
      return;
    }

    roomSocket.emit('skip-vote:toggle', {
      roomId: currentRoom.id,
      spotifyTrackId:
        currentRoom.currentTrack.spotifyTrackId,
      playbackVersion: currentRoom.playbackVersion,
    });
  }, [currentRoom]);

  const sendChatMessage = useCallback(
    (message: string): void => {
      if (!currentRoom) {
        return;
      }

      roomSocket.emit('chat:send', {
        roomId: currentRoom.id,
        message,
      });
    },
    [currentRoom],
  );

  const setReaction = useCallback(
    (reaction: AllowedReaction): void => {
      if (!currentRoom?.currentTrack) {
        const message =
          'No puedes reaccionar porque no hay una cancion activa.';
        setError(message);
        notify.genericError(message);
        return;
      }

      roomSocket.emit('reaction:set', {
        roomId: currentRoom.id,
        spotifyTrackId:
          currentRoom.currentTrack.spotifyTrackId,
        playbackVersion: currentRoom.playbackVersion,
        reaction,
      });
    },
    [currentRoom],
  );

  const dismissReactionBurst = useCallback(
    (burstId: string): void => {
      setReactionBursts((previousBursts) =>
        previousBursts.filter(
          (burst) => burst.id !== burstId,
        ),
      );
    },
    [],
  );

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  return {
    currentRoom,
    rooms,
    myRooms,
    isConnected,
    error,
    lastPlaybackState,
    lastPlaybackCommand,
    chatMessages,
    reactionBursts,
    userId,
    isHost:
      Boolean(userId) && currentRoom?.hostId === userId,
    createRoom,
    joinRoom,
    enterRoom,
    leaveRoom,
    abandonRoom,
    archiveRoom,
    addToQueue,
    removeFromQueue,
    clearQueue,
    addToPlaylist,
    removeFromPlaylist,
    addPlaylistTrackToQueue,
    addPlaylistToQueue,
    syncPlayback,
    sendPlaybackCommand,
    notifyTrackEnded,
    setControlMode,
    setSkipMode,
    updatePlaybackPresence,
    toggleSkipVote,
    sendChatMessage,
    setReaction,
    dismissReactionBurst,
    clearError,
  };
}

export type RoomController = ReturnType<typeof useRoom>;
