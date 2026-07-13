import {
  HttpException,
  Logger,
  UnauthorizedException,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import {
  Namespace,
  Socket,
} from 'socket.io';

import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { PlaybackState } from './interfaces/room.interface';
import { AddToQueueDto } from './dto/add-to-queue.dto';
import { ChatSendDto } from './dto/chat-send.dto';
import { ControlModeDto } from './dto/control-mode.dto';
import { CreateRoomDto } from './dto/create-room.dto';
import { JoinRoomDto } from './dto/join-room.dto';
import { LeaveRoomDto } from './dto/leave-room.dto';
import { PlaybackCommandDto } from './dto/playback-command.dto';
import { PlaybackPresenceDto } from './dto/playback-presence.dto';
import { PlaylistTrackActionDto } from './dto/playlist-track-action.dto';
import { PlaylistTrackDto } from './dto/playlist-track.dto';
import { ReactionSetDto } from './dto/reaction-set.dto';
import { RemoveFromQueueDto } from './dto/remove-from-queue.dto';
import { RoomActionDto } from './dto/room-action.dto';
import { SkipModeDto } from './dto/skip-mode.dto';
import { SkipVoteDto } from './dto/skip-vote.dto';
import { SyncPlaybackDto } from './dto/sync-playback.dto';
import { TrackEndedDto } from './dto/track-ended.dto';
import { RoomsService } from './rooms.service';

interface AuthenticatedSocketData {
  userId: string;
  joinedRooms: Set<string>;
}

export const roomsGatewayOptions = {
  namespace: '/rooms',
  transports: ['websocket', 'polling'],
};

@WebSocketGateway(roomsGatewayOptions)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) =>
      new WsException(
        errors.flatMap((error) =>
          Object.values(error.constraints ?? {}),
        ),
      ),
  }),
)
export class RoomsGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect
{
  private readonly logger = new Logger(
    RoomsGateway.name,
  );

  private readonly roomSockets = new Map<
    string,
    Map<string, Set<string>>
  >();

  private readonly userSockets = new Map<
    string,
    Set<string>
  >();

  private readonly syncRateLimit = new Map<
    string,
    number
  >();

  @WebSocketServer()
  server!: Namespace;

  constructor(
    private readonly roomsService: RoomsService,
    private readonly jwtService: JwtService,
  ) {}

  handleConnection(client: Socket): void {
    try {
      const token = this.getHandshakeToken(client);
      const payload =
        this.jwtService.verify<JwtPayload>(token);

      this.setSocketData(client, {
        userId: payload.sub,
        joinedRooms: new Set<string>(),
      });
      this.addUserSocket(payload.sub, client.id);

      client.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
      client.emit(
        'rooms:list',
        this.roomsService.getMyRooms(payload.sub),
      );

      this.logger.log(
        `Cliente conectado a /rooms: ${client.id}`,
      );
    } catch {
      client.emit('exception', {
        message: 'Token de sala invalido o ausente.',
      });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const data = this.getSocketData(client);

    if (!data) {
      return;
    }

    this.removeUserSocket(data.userId, client.id);

    for (const roomId of data.joinedRooms) {
      this.removeSocketFromPresence(
        roomId,
        data.userId,
        client.id,
      );
    }

    this.logger.log(
      `Cliente desconectado de /rooms: ${client.id}`,
    );
  }

  @SubscribeMessage('create-room')
  async handleCreateRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: CreateRoomDto,
  ): Promise<void> {
    try {
      const userId = this.requireUserId(client);
      const room = await this.roomsService.createRoom(
        userId,
        payload.name,
      );

      await client.join(room.id);
      this.addSocketToPresence(room.id, userId, client.id);
      this.getSocketData(client)?.joinedRooms.add(room.id);

      client.emit('room-created', room);
      client.emit('chat:history', []);
      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
      this.emitMyRooms(userId);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('join-room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomDto,
  ): Promise<void> {
    try {
      const userId = this.requireUserId(client);
      const room = await this.roomsService.joinRoom(
        payload.roomCode,
        userId,
      );

      await client.join(room.id);
      this.addSocketToPresence(room.id, userId, client.id);
      this.getSocketData(client)?.joinedRooms.add(room.id);

      client.emit('room-joined', room);
      client.emit(
        'playback-state',
        this.roomsService.getPlaybackState(room.id),
      );
      client.emit(
        'chat:history',
        this.roomsService.getChatHistory(room.id, userId),
      );
      client.emit('reaction:updated', room.reactionState);

      this.server.to(room.id).emit('room-updated', room);
      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
      this.emitMyRooms(userId);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('leave-room')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: LeaveRoomDto,
  ): Promise<void> {
    try {
      const userId = this.requireUserId(client);
      const room = this.roomsService.leaveRoom(
        payload.roomId,
        userId,
      );

      await client.leave(payload.roomId);
      this.removeAllUserSocketsFromRoom(
        payload.roomId,
        userId,
      );
      this.getSocketData(client)?.joinedRooms.delete(
        payload.roomId,
      );

      if (room === null) {
        this.server.emit('room-deleted', {
          roomId: payload.roomId,
        });
      } else {
        this.server
          .to(room.id)
          .emit('room-updated', room);
      }

      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
      this.emitMyRooms(userId);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:leave')
  async handleRoomLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: LeaveRoomDto,
  ): Promise<void> {
    await this.handleLeaveRoom(client, payload);
  }

  @SubscribeMessage('add-to-queue')
  async handleAddToQueue(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: AddToQueueDto,
  ): Promise<void> {
    try {
      const room = await this.roomsService.addToQueue(
        payload.roomId,
        this.requireUserId(client),
        payload.trackInput,
      );

      this.server.to(room.id).emit('room-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('queue:add')
  async handleQueueAdd(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: AddToQueueDto,
  ): Promise<void> {
    await this.handleAddToQueue(client, payload);
  }

  @SubscribeMessage('remove-from-queue')
  handleRemoveFromQueue(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RemoveFromQueueDto,
  ): void {
    try {
      const room = this.roomsService.removeFromQueue(
        payload.roomId,
        this.requireUserId(client),
        payload.index,
      );

      this.server.to(room.id).emit('room-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('queue:clear')
  handleClearQueue(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionDto,
  ): void {
    try {
      const room = this.roomsService.clearQueue(
        payload.roomId,
        this.requireUserId(client),
      );

      this.server.to(room.id).emit('room-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('playlist:add')
  async handlePlaylistAdd(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PlaylistTrackDto,
  ): Promise<void> {
    try {
      const room =
        await this.roomsService.addToPlaylist(
          payload.roomId,
          this.requireUserId(client),
          payload.trackInput,
        );

      this.server.to(room.id).emit('room-updated', room);
      this.emitMyRoomsForRoom(room.id);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('playlist:remove')
  handlePlaylistRemove(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PlaylistTrackActionDto,
  ): void {
    try {
      const room =
        this.roomsService.removeFromPlaylist(
          payload.roomId,
          this.requireUserId(client),
          payload.trackId,
        );

      this.server.to(room.id).emit('room-updated', room);
      this.emitMyRoomsForRoom(room.id);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('playlist:add-to-queue')
  handlePlaylistAddToQueue(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PlaylistTrackActionDto,
  ): void {
    try {
      const room =
        this.roomsService.addPlaylistTrackToQueue(
          payload.roomId,
          this.requireUserId(client),
          payload.trackId,
        );

      this.server.to(room.id).emit('room-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('playlist:add-all-to-queue')
  handlePlaylistAddAllToQueue(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionDto,
  ): void {
    try {
      const room = this.roomsService.addPlaylistToQueue(
        payload.roomId,
        this.requireUserId(client),
      );

      this.server.to(room.id).emit('room-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:enter')
  async handleRoomEnter(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionDto,
  ): Promise<void> {
    try {
      const userId = this.requireUserId(client);
      const room = this.roomsService.enterRoom(
        payload.roomId,
        userId,
      );

      await client.join(room.id);
      this.addSocketToPresence(room.id, userId, client.id);
      this.getSocketData(client)?.joinedRooms.add(room.id);
      client.emit('room-joined', room);
      client.emit(
        'playback-state',
        this.roomsService.getPlaybackState(room.id),
      );
      client.emit(
        'chat:history',
        this.roomsService.getChatHistory(room.id, userId),
      );
      client.emit('reaction:updated', room.reactionState);
      this.server.to(room.id).emit('room-updated', room);
      this.emitMyRoomsForRoom(room.id);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:abandon')
  async handleRoomAbandon(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionDto,
  ): Promise<void> {
    try {
      const userId = this.requireUserId(client);
      const room = this.roomsService.abandonRoom(
        payload.roomId,
        userId,
      );

      await client.leave(payload.roomId);
      this.removeAllUserSocketsFromRoom(
        payload.roomId,
        userId,
      );
      this.getSocketData(client)?.joinedRooms.delete(
        payload.roomId,
      );

      if (room) {
        this.server.to(room.id).emit('room-updated', room);
        this.emitMyRoomsForRoom(room.id);
      } else {
        this.server.emit('room-deleted', {
          roomId: payload.roomId,
        });
      }

      client.emit(
        'rooms:list',
        this.roomsService.getMyRooms(userId),
      );
      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:archive')
  handleRoomArchive(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionDto,
  ): void {
    try {
      const room = this.roomsService.archiveRoom(
        payload.roomId,
        this.requireUserId(client),
      );

      this.server.to(room.id).emit('room-updated', room);
      this.emitMyRoomsForRoom(room.id);
      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:delete')
  handleRoomDelete(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: RoomActionDto,
  ): void {
    try {
      const room = this.roomsService.deleteRoom(
        payload.roomId,
        this.requireUserId(client),
      );

      this.server.emit('room-deleted', { roomId: room.id });
      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:set-control-mode')
  handleSetControlMode(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ControlModeDto,
  ): void {
    try {
      const room = this.roomsService.setControlMode(
        payload.roomId,
        this.requireUserId(client),
        payload.controlMode,
      );

      this.server.to(room.id).emit('room-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('room:set-skip-mode')
  handleSetSkipMode(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SkipModeDto,
  ): void {
    try {
      const room = this.roomsService.setSkipMode(
        payload.roomId,
        this.requireUserId(client),
        payload.skipMode,
      );

      this.server.to(room.id).emit('room-updated', room);
      this.server
        .to(room.id)
        .emit('skip-vote:updated', room.skipVote);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('playback:presence')
  handlePlaybackPresence(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PlaybackPresenceDto,
  ): void {
    try {
      const room =
        this.roomsService.updatePlaybackPresence(
          payload.roomId,
          this.requireUserId(client),
          {
            playerReady: payload.playerReady,
            followingRoomPlayback:
              payload.followingRoomPlayback,
            synchronizedPlaybackVersion:
              payload.synchronizedPlaybackVersion ?? null,
          },
        );

      this.server.to(room.id).emit('room-updated', room);
      this.server
        .to(room.id)
        .emit('playback:presence-updated', room);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('skip-vote:toggle')
  handleSkipVoteToggle(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SkipVoteDto,
  ): void {
    try {
      const result = this.roomsService.toggleSkipVote(
        payload.roomId,
        this.requireUserId(client),
        payload.spotifyTrackId,
        payload.playbackVersion,
      );

      this.server
        .to(payload.roomId)
        .emit('skip-vote:updated', result.room.skipVote);
      this.server
        .to(payload.roomId)
        .emit('room-updated', result.room);

      if (result.playbackState) {
        this.emitPlaybackState(
          payload.roomId,
          result.playbackState,
        );
      }
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('chat:send')
  handleChatSend(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ChatSendDto,
  ): void {
    try {
      const message = this.roomsService.sendChatMessage(
        payload.roomId,
        this.requireUserId(client),
        payload.message,
      );

      this.server
        .to(payload.roomId)
        .emit('chat:message', message);
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('reaction:set')
  handleReactionSet(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ReactionSetDto,
  ): void {
    try {
      const result = this.roomsService.setReaction(
        payload.roomId,
        this.requireUserId(client),
        payload.spotifyTrackId,
        payload.playbackVersion,
        payload.reaction,
      );

      this.server
        .to(payload.roomId)
        .emit('reaction:updated', result.state);

      if (result.burst) {
        this.server
          .to(payload.roomId)
          .emit('reaction:burst', result.burst);
      }
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('sync-playback')
  handleSyncPlayback(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SyncPlaybackDto,
  ): void {
    try {
      const userId = this.requireUserId(client);

      if (!this.canSyncNow(userId, payload.roomId)) {
        return;
      }

      const playbackState =
          this.roomsService.setPlaybackState(
          payload.roomId,
          userId,
          payload.isPlaying,
          payload.position,
          payload.trackUri,
        );

      this.emitPlaybackState(
        payload.roomId,
        playbackState,
      );
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('playback:command')
  handlePlaybackCommand(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: PlaybackCommandDto,
  ): void {
    try {
      const userId = this.requireUserId(client);
      const room = this.roomsService.getRoom(payload.roomId);

      if (
        payload.action === 'next' &&
        room.skipMode === 'vote' &&
        room.currentTrack
      ) {
        const result = this.roomsService.toggleSkipVote(
          payload.roomId,
          userId,
          room.currentTrack.spotifyTrackId,
          room.playbackVersion,
        );

        this.server
          .to(payload.roomId)
          .emit('skip-vote:updated', result.room.skipVote);
        this.server
          .to(payload.roomId)
          .emit('room-updated', result.room);

        if (result.playbackState) {
          this.emitPlaybackState(
            payload.roomId,
            result.playbackState,
          );
        }

        return;
      }

      const playbackState =
        payload.action === 'play'
          ? this.roomsService.startPlayback(
              payload.roomId,
              userId,
            )
          : payload.action === 'next'
          ? this.roomsService.nextTrack(
              payload.roomId,
              userId,
            )
          : payload.action === 'previous'
            ? this.roomsService.previousTrack(
                payload.roomId,
                userId,
              )
            : this.roomsService.controlPlayback(
                payload.roomId,
                userId,
                payload.action === 'seek'
                  ? {
                      action: 'seek',
                      position: payload.position ?? 0,
                    }
                  : { action: payload.action },
              );

      this.emitPlaybackState(
        payload.roomId,
        playbackState,
      );
    } catch (error) {
      throw this.toWsException(error);
    }
  }

  @SubscribeMessage('track:ended')
  handleTrackEnded(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: TrackEndedDto,
  ): void {
    try {
      const playbackState =
        this.roomsService.processTrackEnded(
          this.requireUserId(client),
          payload,
        );

      this.emitPlaybackState(
        payload.roomId,
        playbackState,
      );
    } catch (error) {
      if (
        error instanceof HttpException &&
        error.message === 'La transicion ya fue procesada.'
      ) {
        return;
      }

      throw this.toWsException(error);
    }
  }

  private getHandshakeToken(client: Socket): string {
    const auth = client.handshake.auth;
    const token =
      typeof auth.token === 'string'
        ? auth.token
        : undefined;

    if (!token) {
      throw new UnauthorizedException(
        'Token de sala ausente.',
      );
    }

    return token;
  }

  private requireUserId(client: Socket): string {
    const data = this.getSocketData(client);

    if (!data?.userId) {
      throw new UnauthorizedException(
        'Socket no autenticado.',
      );
    }

    return data.userId;
  }

  private getSocketData(
    client: Socket,
  ): AuthenticatedSocketData | undefined {
    const data =
      client.data as Partial<AuthenticatedSocketData>;

    return data.userId && data.joinedRooms
      ? {
          userId: data.userId,
          joinedRooms: data.joinedRooms,
        }
      : undefined;
  }

  private setSocketData(
    client: Socket,
    data: AuthenticatedSocketData,
  ): void {
    client.data.userId = data.userId;
    client.data.joinedRooms = data.joinedRooms;
  }

  private addSocketToPresence(
    roomId: string,
    userId: string,
    socketId: string,
  ): void {
    const userSockets =
      this.roomSockets.get(roomId) ??
      new Map<string, Set<string>>();

    const sockets =
      userSockets.get(userId) ?? new Set<string>();

    sockets.add(socketId);
    userSockets.set(userId, sockets);
    this.roomSockets.set(roomId, userSockets);
  }

  private removeSocketFromPresence(
    roomId: string,
    userId: string,
    socketId: string,
  ): void {
    const userSockets = this.roomSockets.get(roomId);
    const sockets = userSockets?.get(userId);

    if (!userSockets || !sockets) {
      return;
    }

    sockets.delete(socketId);

    if (sockets.size > 0) {
      return;
    }

    userSockets.delete(userId);

    if (userSockets.size === 0) {
      this.roomSockets.delete(roomId);
    }

    const room =
      this.roomsService.removeDisconnectedUser(
        roomId,
        userId,
      );

    if (room === null) {
      this.server.emit('room-deleted', { roomId });
    } else {
      this.server.to(roomId).emit('room-updated', room);
    }

    this.server.emit(
      'rooms-updated',
      this.roomsService.getAllRooms(),
    );
  }

  private removeAllUserSocketsFromRoom(
    roomId: string,
    userId: string,
  ): void {
    const userSockets = this.roomSockets.get(roomId);

    userSockets?.delete(userId);

    if (userSockets?.size === 0) {
      this.roomSockets.delete(roomId);
    }
  }

  private addUserSocket(
    userId: string,
    socketId: string,
  ): void {
    const sockets =
      this.userSockets.get(userId) ?? new Set<string>();

    sockets.add(socketId);
    this.userSockets.set(userId, sockets);
  }

  private removeUserSocket(
    userId: string,
    socketId: string,
  ): void {
    const sockets = this.userSockets.get(userId);

    if (!sockets) {
      return;
    }

    sockets.delete(socketId);

    if (sockets.size === 0) {
      this.userSockets.delete(userId);
    }
  }

  private emitPlaybackState(
    roomId: string,
    playbackState: PlaybackState,
  ): void {
    this.server
      .to(roomId)
      .emit('playback-state', playbackState);
    this.server
      .to(roomId)
      .emit('playback:state', playbackState);
    this.server
      .to(roomId)
      .emit('room-updated', this.roomsService.getRoom(roomId));
    this.server
      .to(roomId)
      .emit(
        'playback:command',
        this.roomsService.toPlaybackCommand(
          playbackState,
        ),
      );
  }

  private emitMyRooms(userId: string): void {
    const myRooms = this.roomsService.getMyRooms(userId);
    const sockets = this.userSockets.get(userId);

    for (const socketId of sockets ?? []) {
      this.server.sockets?.get(socketId)?.emit(
        'rooms:list',
        myRooms,
      );
    }
  }

  private emitMyRoomsForRoom(roomId: string): void {
    const room = this.roomsService.getRoom(roomId);

    for (const userId of room.members) {
      this.emitMyRooms(userId);
    }
  }

  private canSyncNow(
    userId: string,
    roomId: string,
  ): boolean {
    const key = `${userId}:${roomId}`;
    const now = Date.now();
    const lastSync = this.syncRateLimit.get(key) ?? 0;

    if (now - lastSync < 500) {
      return false;
    }

    this.syncRateLimit.set(key, now);
    return true;
  }

  private toWsException(error: unknown): WsException {
    if (error instanceof WsException) {
      return error;
    }

    if (error instanceof HttpException) {
      const response = error.getResponse();

      if (typeof response === 'string') {
        return new WsException(response);
      }

      return new WsException(response);
    }

    return new WsException(
      'Ocurrio un error inesperado en la sala.',
    );
  }
}
