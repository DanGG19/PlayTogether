export interface Room {
  id: string;
  name: string;
  hostId: string;
  participants: string[];
  queue: string[];
  currentTrack: string | null;
  isPlaying: boolean;
  position: number;
  createdAt: string;
}

export interface PlaybackState {
  roomId: string;
  isPlaying: boolean;
  position: number;
  currentTrack: string | null;
}

export interface RoomDeletedPayload {
  roomId: string;
}

export interface SocketException {
  message?: string | string[];
  error?: string;
}

export interface CreateRoomPayload {
  hostId: string;
  name: string;
}

export interface JoinRoomPayload {
  roomId: string;
  userId: string;
}

export interface LeaveRoomPayload {
  roomId: string;
  userId: string;
}

export interface AddToQueuePayload {
  roomId: string;
  trackUri: string;
}

export interface RemoveFromQueuePayload {
  roomId: string;
  index: number;
}

export interface PlaybackControlPayload {
  roomId: string;
  isPlaying: boolean;
  position?: number;
  trackUri?: string;
}

export interface ServerToClientEvents {
  'rooms-updated': (rooms: Room[]) => void;
  'room-created': (room: Room) => void;
  'room-joined': (room: Room) => void;
  'room-updated': (room: Room) => void;
  'room-deleted': (payload: RoomDeletedPayload) => void;
  'playback-state': (state: PlaybackState) => void;
  exception: (error: SocketException) => void;
}

export interface ClientToServerEvents {
  'create-room': (payload: CreateRoomPayload) => void;
  'join-room': (payload: JoinRoomPayload) => void;
  'leave-room': (payload: LeaveRoomPayload) => void;
  'add-to-queue': (payload: AddToQueuePayload) => void;
  'remove-from-queue': (
    payload: RemoveFromQueuePayload,
  ) => void;
  'playback-control': (
    payload: PlaybackControlPayload,
  ) => void;
}