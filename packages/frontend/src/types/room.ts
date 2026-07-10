export type ControlMode = 'host_only' | 'everyone';

export type SkipMode = 'vote' | 'direct';

export type RoomStatus = 'active' | 'archived';

export type AllowedReaction =
  | '❤️'
  | '🔥'
  | '🏳️‍🌈'
  | '😂'
  | '😮'
  | '👎';

export interface RoomTrack {
  id: string;
  spotifyTrackId: string;
  uri: string;
  name: string;
  artists: string[];
  albumName: string;
  imageUrl: string | null;
  durationMs: number;
  addedByUserId: string;
  addedByDisplayName: string;
  addedAt: string;
}

export interface RoomMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'host' | 'member';
  isConnected: boolean;
}

export interface RoomPlaybackPresence {
  userId: string;
  playerReady: boolean;
  followingRoomPlayback: boolean;
  synchronizedPlaybackVersion: number | null;
}

export interface SkipVoteVoter {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface SkipVoteState {
  spotifyTrackId: string | null;
  playbackVersion: number | null;
  votes: string[];
  voterProfiles: SkipVoteVoter[];
  requiredVotes: number;
  locked: boolean;
}

export interface RoomChatMessage {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  message: string;
  sentAt: string;
}

export interface ReactionUser {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ReactionCount {
  reaction: AllowedReaction;
  count: number;
  users: ReactionUser[];
}

export interface TrackReactionState {
  spotifyTrackId: string | null;
  playbackVersion: number | null;
  reactionsByUser: Record<string, AllowedReaction>;
  counts: ReactionCount[];
}

export interface ReactionBurstPayload {
  id: string;
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
  reaction: AllowedReaction;
  displayName: string;
  createdAt: string;
}

export interface ReactionBurst extends ReactionBurstPayload {
  xPercent: number;
  receivedAt: number;
}

export interface Room {
  id: string;
  roomCode: string;
  name: string;
  hostId: string;
  controlMode: ControlMode;
  skipMode: SkipMode;
  status: RoomStatus;
  members: string[];
  memberProfiles: RoomMember[];
  connectedUserIds: string[];
  playbackPresence: RoomPlaybackPresence[];
  skipVote: SkipVoteState;
  reactionState: TrackReactionState;
  chatMessages: RoomChatMessage[];
  participants: string[];
  queue: RoomTrack[];
  playlist: RoomTrack[];
  history: RoomTrack[];
  currentTrack: RoomTrack | null;
  isPlaying: boolean;
  position: number;
  playbackVersion: number;
  activeTransitionId: string | null;
  lastUpdated: number;
  createdAt: string;
  archivedAt: string | null;
}

export interface PlaybackState {
  roomId: string;
  playbackVersion: number;
  trackUri: string | null;
  track: RoomTrack | null;
  isPlaying: boolean;
  position: number;
  lastUpdated: number;
  senderId: string | 'system';
}

export interface RoomDeletedPayload {
  roomId: string;
}

export interface SocketException {
  message?: string | string[];
  error?: string;
}

export interface CreateRoomPayload {
  name: string;
}

export interface JoinRoomPayload {
  roomCode: string;
}

export interface RoomActionPayload {
  roomId: string;
}

export interface AddToQueuePayload {
  roomId: string;
  trackInput: string;
}

export interface PlaylistTrackPayload {
  roomId: string;
  trackInput: string;
}

export interface PlaylistTrackActionPayload {
  roomId: string;
  trackId: string;
}

export interface LeaveRoomPayload {
  roomId: string;
}

export interface RemoveFromQueuePayload {
  roomId: string;
  index: number;
}

export interface SyncPlaybackPayload {
  roomId: string;
  trackUri: string | null;
  isPlaying: boolean;
  position: number;
}

export interface PlaybackCommandPayload {
  roomId: string;
  action: 'play' | 'pause' | 'seek' | 'next' | 'previous';
  position?: number;
}

export interface RemotePlaybackCommand {
  roomId: string;
  action:
    | 'play_track'
    | 'play'
    | 'pause'
    | 'seek'
    | 'stop';
  trackUri: string | null;
  positionMs: number;
  playbackVersion: number;
  transitionId: string;
}

export interface TrackEndedPayload {
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
}

export interface ControlModePayload {
  roomId: string;
  controlMode: ControlMode;
}

export interface SkipModePayload {
  roomId: string;
  skipMode: SkipMode;
}

export interface PlaybackPresencePayload {
  roomId: string;
  playerReady: boolean;
  followingRoomPlayback: boolean;
  synchronizedPlaybackVersion: number | null;
}

export interface SkipVotePayload {
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
}

export interface ChatSendPayload {
  roomId: string;
  message: string;
}

export interface ReactionSetPayload {
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
  reaction: AllowedReaction;
}

export interface ServerToClientEvents {
  'rooms-updated': (rooms: Room[]) => void;
  'rooms:list': (rooms: Room[]) => void;
  'room-created': (room: Room) => void;
  'room-joined': (room: Room) => void;
  'room-updated': (room: Room) => void;
  'room-deleted': (payload: RoomDeletedPayload) => void;
  'playback-state': (state: PlaybackState) => void;
  'playback:state': (state: PlaybackState) => void;
  'playback:command': (
    command: RemotePlaybackCommand,
  ) => void;
  'playback:presence-updated': (room: Room) => void;
  'skip-vote:updated': (state: SkipVoteState) => void;
  'chat:history': (messages: RoomChatMessage[]) => void;
  'chat:message': (message: RoomChatMessage) => void;
  'reaction:updated': (state: TrackReactionState) => void;
  'reaction:burst': (burst: ReactionBurstPayload) => void;
  exception: (error: SocketException) => void;
}

export interface ClientToServerEvents {
  'create-room': (payload: CreateRoomPayload) => void;
  'join-room': (payload: JoinRoomPayload) => void;
  'room:enter': (payload: RoomActionPayload) => void;
  'room:leave': (payload: LeaveRoomPayload) => void;
  'leave-room': (payload: LeaveRoomPayload) => void;
  'room:abandon': (payload: RoomActionPayload) => void;
  'room:archive': (payload: RoomActionPayload) => void;
  'room:delete': (payload: RoomActionPayload) => void;
  'room:set-control-mode': (
    payload: ControlModePayload,
  ) => void;
  'room:set-skip-mode': (payload: SkipModePayload) => void;
  'add-to-queue': (payload: AddToQueuePayload) => void;
  'queue:add': (payload: AddToQueuePayload) => void;
  'queue:clear': (payload: RoomActionPayload) => void;
  'remove-from-queue': (
    payload: RemoveFromQueuePayload,
  ) => void;
  'playlist:add': (
    payload: PlaylistTrackPayload,
  ) => void;
  'playlist:remove': (
    payload: PlaylistTrackActionPayload,
  ) => void;
  'playlist:add-to-queue': (
    payload: PlaylistTrackActionPayload,
  ) => void;
  'playlist:add-all-to-queue': (
    payload: RoomActionPayload,
  ) => void;
  'sync-playback': (payload: SyncPlaybackPayload) => void;
  'playback:command': (
    payload: PlaybackCommandPayload,
  ) => void;
  'playback:presence': (
    payload: PlaybackPresencePayload,
  ) => void;
  'skip-vote:toggle': (payload: SkipVotePayload) => void;
  'chat:send': (payload: ChatSendPayload) => void;
  'reaction:set': (payload: ReactionSetPayload) => void;
  'track:ended': (payload: TrackEndedPayload) => void;
}
