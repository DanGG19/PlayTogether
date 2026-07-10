import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  IsNull,
  Repository,
} from 'typeorm';

import {
  RoomChatMessageEntity,
  RoomEntity,
  RoomHistoryItemEntity,
  RoomMemberEntity,
  RoomPlaybackStateEntity,
  RoomPlaylistItemEntity,
  RoomQueueItemEntity,
} from './entities';
import type { Room } from './interfaces/room.interface';
import { RoomStateMapper } from './room-state.mapper';

@Injectable()
export class RoomsPersistenceService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly mapper: RoomStateMapper,
    @InjectRepository(RoomEntity)
    private readonly roomRepository: Repository<RoomEntity>,
    @InjectRepository(RoomMemberEntity)
    private readonly memberRepository: Repository<RoomMemberEntity>,
    @InjectRepository(RoomPlaylistItemEntity)
    private readonly playlistRepository: Repository<RoomPlaylistItemEntity>,
    @InjectRepository(RoomQueueItemEntity)
    private readonly queueRepository: Repository<RoomQueueItemEntity>,
    @InjectRepository(RoomHistoryItemEntity)
    private readonly historyRepository: Repository<RoomHistoryItemEntity>,
    @InjectRepository(RoomChatMessageEntity)
    private readonly chatRepository: Repository<RoomChatMessageEntity>,
    @InjectRepository(RoomPlaybackStateEntity)
    private readonly playbackRepository: Repository<RoomPlaybackStateEntity>,
  ) {}

  async loadRooms(): Promise<Room[]> {
    const rooms = await this.roomRepository.find({
      order: { createdAt: 'ASC' },
    });

    const hydratedRooms = await Promise.all(
      rooms.map(async (room) => {
        const [
          members,
          playlist,
          queue,
          history,
          chatMessages,
          playbackState,
        ] = await Promise.all([
          this.memberRepository.find({
            where: { roomId: room.id },
            relations: {
              user:true,
            },
            order: { joinedAt: 'ASC' },
          }),
          this.playlistRepository.find({
            where: {
              roomId: room.id,
              removedAt: IsNull(),
            },
            relations: {
              addedByUser: true,
            },
            order: { position: 'ASC' },
          }),
          this.queueRepository.find({
            where: { roomId: room.id },
            relations: {
              addedByUser: true,
            },
            order: { position: 'ASC' },
          }),
          this.historyRepository.find({
            where: { roomId: room.id },
            order: { position: 'ASC' },
          }),
          this.chatRepository.find({
            where: { roomId: room.id },
            order: { sentAt: 'DESC' },
            take: 100,
          }),
          this.playbackRepository.findOne({
            where: { roomId: room.id },
          }),
        ]);

        return this.mapper.toRoom({
          room,
          members,
          playlist,
          queue,
          history,
          chatMessages,
          playbackState,
        });
      }),
    );

    return hydratedRooms;
  }

  async saveRoom(room: Room): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.save(RoomEntity, {
        id: room.id,
        code: room.roomCode,
        name: room.name,
        hostUserId: room.hostId,
        status: room.status,
        controlMode: room.controlMode,
        skipMode: room.skipMode,
        createdAt: room.createdAt,
        archivedAt: room.archivedAt,
      });

      await this.saveMembers(manager, room);

      await manager.delete(RoomQueueItemEntity, {
        roomId: room.id,
      });
      await manager.delete(RoomPlaylistItemEntity, {
        roomId: room.id,
      });
      await manager.delete(RoomHistoryItemEntity, {
        roomId: room.id,
      });
      await manager.delete(RoomChatMessageEntity, {
        roomId: room.id,
      });

      if (room.playlist.length > 0) {
        await manager.save(
          RoomPlaylistItemEntity,
          room.playlist.map((track, index) =>
            this.mapper.trackToPlaylistItem(
              room.id,
              track,
              index,
            ),
          ),
        );
      }

      if (room.queue.length > 0) {
        await manager.save(
          RoomQueueItemEntity,
          room.queue.map((track, index) =>
            this.mapper.trackToQueueItem(room.id, track, index),
          ),
        );
      }

      if (room.history.length > 0) {
        await manager.save(
          RoomHistoryItemEntity,
          room.history.map((track, index) =>
            this.mapper.trackToHistoryItem(
              room.id,
              track,
              room.playbackVersion,
              index,
            ),
          ),
        );
      }

      if (room.chatMessages.length > 0) {
        await manager.save(
          RoomChatMessageEntity,
          room.chatMessages.slice(-100).map((message) => ({
            id: message.id,
            roomId: message.roomId,
            userId: message.userId,
            displayNameSnapshot: message.displayName,
            avatarUrlSnapshot: message.avatarUrl,
            message: message.message,
            sentAt: message.sentAt,
          })),
        );
      }

      await manager.save(RoomPlaybackStateEntity, {
        roomId: room.id,
        currentSpotifyTrackId:
          room.currentTrack?.spotifyTrackId ?? null,
        currentUri: room.currentTrack?.uri ?? null,
        currentTrackSnapshot:
          this.mapper.trackToPlaybackSnapshot(
            room.currentTrack,
          ),
        isPlaying: room.isPlaying,
        positionMs: room.position,
        playbackVersion: room.playbackVersion,
        lastUpdatedAt: new Date(room.lastUpdated),
      });
    });
  }

  async deleteRoom(roomId: string): Promise<void> {
    await this.roomRepository.delete({ id: roomId });
  }

  private async saveMembers(
    manager: EntityManager,
    room: Room,
  ): Promise<void> {
    const existingMembers = await manager.find(RoomMemberEntity, {
      where: { roomId: room.id },
    });
    const activeUserIds = new Set(room.members);
    const now = new Date();

    for (const member of existingMembers) {
      if (
        !activeUserIds.has(member.userId) &&
        member.leftAt === null
      ) {
        member.leftAt = now;
        await manager.save(RoomMemberEntity, member);
      }
    }

    for (const userId of room.members) {
      const existingMember = existingMembers.find(
        (member) => member.userId === userId,
      );

      if (existingMember) {
        existingMember.role =
          userId === room.hostId ? 'host' : 'member';
        existingMember.leftAt = null;
        await manager.save(RoomMemberEntity, existingMember);
        continue;
      }

      await manager.save(RoomMemberEntity, {
        roomId: room.id,
        userId,
        role: userId === room.hostId ? 'host' : 'member',
        joinedAt: now,
        leftAt: null,
      });
    }
  }
}
