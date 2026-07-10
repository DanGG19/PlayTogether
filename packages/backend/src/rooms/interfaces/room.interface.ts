export type ControlMode = 'host_only' | 'everyone';

export type SkipMode = 'vote' | 'direct';

export type RoomStatus = 'active' | 'archived';

export const ALLOWED_REACTIONS = [
  '❤️',
  '🔥',
  '🏳️‍🌈',
  '😂',
  '😮',
  '👎',
] as const;

export type AllowedReaction =
  (typeof ALLOWED_REACTIONS)[number];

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
  addedAt: Date;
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
  sentAt: Date;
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

export interface ReactionBurst {
  id: string;
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
  reaction: AllowedReaction;
  displayName: string;
  createdAt: Date;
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
  createdAt: Date;
  archivedAt: Date | null;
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

export interface PlaybackCommand {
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
