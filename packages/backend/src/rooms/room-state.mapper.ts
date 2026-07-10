import { Injectable } from '@nestjs/common';

import type {
  Room,
  RoomChatMessage,
  RoomMember,
  RoomTrack,
  SkipVoteState,
  TrackReactionState,
} from './interfaces/room.interface';
import type { User } from '../users/user.entity';
import {
  RoomChatMessageEntity,
  RoomEntity,
  RoomHistoryItemEntity,
  RoomMemberEntity,
  RoomPlaybackStateEntity,
  RoomPlaylistItemEntity,
  RoomQueueItemEntity,
} from './entities';

export interface PersistedRoomState {
  room: RoomEntity;
  members: RoomMemberEntity[];
  playlist: RoomPlaylistItemEntity[];
  queue: RoomQueueItemEntity[];
  history: RoomHistoryItemEntity[];
  chatMessages: RoomChatMessageEntity[];
  playbackState: RoomPlaybackStateEntity | null;
}

@Injectable()
export class RoomStateMapper {
  toRoom(state: PersistedRoomState): Room {
    const members = state.members
      .filter((member) => member.leftAt === null)
      .sort(
        (left, right) =>
          left.joinedAt.getTime() - right.joinedAt.getTime(),
      );
    const memberIds = members.map((member) => member.userId);
    const playbackState = state.playbackState;
    const currentTrack = playbackState?.currentTrackSnapshot
      ? this.normalizeTrack(playbackState.currentTrackSnapshot)
      : null;
    const playbackVersion =
      playbackState?.playbackVersion ?? 0;
    const lastUpdated =
      playbackState?.lastUpdatedAt.getTime() ??
      state.room.updatedAt.getTime();

    return {
      id: state.room.id,
      roomCode: state.room.code,
      name: state.room.name,
      hostId: state.room.hostUserId,
      controlMode: state.room.controlMode,
      skipMode: state.room.skipMode,
      status: state.room.status,
      members: memberIds,
      memberProfiles: members.map((member) =>
        this.toRoomMember(member, state.room.hostUserId),
      ),
      connectedUserIds: [],
      playbackPresence: memberIds.map((userId) => ({
        userId,
        playerReady: false,
        followingRoomPlayback: false,
        synchronizedPlaybackVersion: null,
      })),
      skipVote: this.createEmptySkipVote(
        currentTrack?.spotifyTrackId ?? null,
        currentTrack ? playbackVersion : null,
        1,
      ),
      reactionState: this.createEmptyReactionState(
        currentTrack?.spotifyTrackId ?? null,
        currentTrack ? playbackVersion : null,
      ),
      chatMessages: state.chatMessages
        .sort(
          (left, right) =>
            left.sentAt.getTime() - right.sentAt.getTime(),
        )
        .map((message) => this.toRoomChatMessage(message)),
      participants: [...memberIds],
      queue: state.queue
        .sort((left, right) => left.position - right.position)
        .map((item) => this.queueItemToTrack(item)),
      playlist: state.playlist
        .filter((item) => item.removedAt === null)
        .sort((left, right) => left.position - right.position)
        .map((item) => this.playlistItemToTrack(item)),
      history: state.history
        .sort((left, right) => left.position - right.position)
        .map((item) => this.historyItemToTrack(item)),
      currentTrack,
      isPlaying: playbackState?.isPlaying ?? false,
      position: playbackState?.positionMs ?? 0,
      playbackVersion,
      activeTransitionId: null,
      lastUpdated,
      createdAt: new Date(state.room.createdAt),
      archivedAt: state.room.archivedAt
        ? new Date(state.room.archivedAt)
        : null,
    };
  }

  trackToPlaylistItem(
    roomId: string,
    track: RoomTrack,
    position: number,
  ): Partial<RoomPlaylistItemEntity> {
    return {
      id: track.id,
      roomId,
      spotifyTrackId: track.spotifyTrackId,
      uri: track.uri,
      name: track.name,
      artists: [...track.artists],
      albumName: track.albumName,
      imageUrl: track.imageUrl,
      durationMs: track.durationMs,
      addedByUserId: track.addedByUserId,
      addedAt: new Date(track.addedAt),
      position,
      removedAt: null,
    };
  }

  trackToQueueItem(
    roomId: string,
    track: RoomTrack,
    position: number,
  ): Partial<RoomQueueItemEntity> {
    return {
      id: track.id,
      roomId,
      sourcePlaylistItemId: null,
      spotifyTrackId: track.spotifyTrackId,
      uri: track.uri,
      name: track.name,
      artists: [...track.artists],
      albumName: track.albumName,
      imageUrl: track.imageUrl,
      durationMs: track.durationMs,
      addedByUserId: track.addedByUserId,
      addedAt: new Date(track.addedAt),
      position,
    };
  }

  trackToHistoryItem(
    roomId: string,
    track: RoomTrack,
    playbackVersion: number,
    position: number,
  ): Partial<RoomHistoryItemEntity> {
    return {
      id: track.id,
      roomId,
      spotifyTrackId: track.spotifyTrackId,
      uri: track.uri,
      name: track.name,
      artists: [...track.artists],
      albumName: track.albumName,
      imageUrl: track.imageUrl,
      durationMs: track.durationMs,
      addedByUserId: track.addedByUserId || null,
      addedByDisplayName: track.addedByDisplayName,
      playbackVersion,
      position,
      startedAt: null,
      endedAt: null,
    };
  }

  trackToPlaybackSnapshot(
    track: RoomTrack | null,
  ): RoomTrack | null {
    return track ? this.normalizeTrack(track) : null;
  }

  private toRoomMember(
    member: RoomMemberEntity,
    hostId: string,
  ): RoomMember {
    return {
      userId: member.userId,
      displayName: this.getUserDisplayName(member.user),
      avatarUrl: null,
      role: member.userId === hostId ? 'host' : 'member',
      isConnected: false,
    };
  }

  private toRoomChatMessage(
    message: RoomChatMessageEntity,
  ): RoomChatMessage {
    return {
      id: message.id,
      roomId: message.roomId,
      userId: message.userId,
      displayName: message.displayNameSnapshot,
      avatarUrl: message.avatarUrlSnapshot,
      message: message.message,
      sentAt: new Date(message.sentAt),
    };
  }

  private playlistItemToTrack(
    item: RoomPlaylistItemEntity,
  ): RoomTrack {
    return this.normalizeTrack({
      id: item.id,
      spotifyTrackId: item.spotifyTrackId,
      uri: item.uri,
      name: item.name,
      artists: item.artists,
      albumName: item.albumName,
      imageUrl: item.imageUrl,
      durationMs: item.durationMs,
      addedByUserId: item.addedByUserId,
      addedByDisplayName: this.getUserDisplayName(
        item.addedByUser,
      ),
      addedAt: item.addedAt,
    });
  }

  private queueItemToTrack(
    item: RoomQueueItemEntity,
  ): RoomTrack {
    return this.normalizeTrack({
      id: item.id,
      spotifyTrackId: item.spotifyTrackId,
      uri: item.uri,
      name: item.name,
      artists: item.artists,
      albumName: item.albumName,
      imageUrl: item.imageUrl,
      durationMs: item.durationMs,
      addedByUserId: item.addedByUserId,
      addedByDisplayName: this.getUserDisplayName(
        item.addedByUser,
      ),
      addedAt: item.addedAt,
    });
  }

  private historyItemToTrack(
    item: RoomHistoryItemEntity,
  ): RoomTrack {
    return this.normalizeTrack({
      id: item.id,
      spotifyTrackId: item.spotifyTrackId,
      uri: item.uri,
      name: item.name,
      artists: item.artists,
      albumName: item.albumName,
      imageUrl: item.imageUrl,
      durationMs: item.durationMs,
      addedByUserId: item.addedByUserId ?? '',
      addedByDisplayName:
        item.addedByDisplayName ?? 'Usuario de Spotify',
      addedAt: item.createdAt,
    });
  }

  private normalizeTrack(track: RoomTrack): RoomTrack {
    return {
      ...track,
      artists: [...track.artists],
      addedAt: new Date(track.addedAt),
    };
  }

  private getUserDisplayName(user?: User | null): string {
    return user?.displayName?.trim() || 'Usuario de Spotify';
  }

  private createEmptySkipVote(
    spotifyTrackId: string | null,
    playbackVersion: number | null,
    requiredVotes: number,
  ): SkipVoteState {
    return {
      spotifyTrackId,
      playbackVersion,
      votes: [],
      voterProfiles: [],
      requiredVotes,
      locked: false,
    };
  }

  private createEmptyReactionState(
    spotifyTrackId: string | null,
    playbackVersion: number | null,
  ): TrackReactionState {
    return {
      spotifyTrackId,
      playbackVersion,
      reactionsByUser: {},
      counts: [],
    };
  }
}
