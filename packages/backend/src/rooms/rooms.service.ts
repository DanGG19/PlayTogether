import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import {
  randomInt,
  randomUUID,
} from 'node:crypto';

import {
  SpotifyService,
  type SpotifyTrackMetadata,
} from '../spotify/spotify.service';
import { UsersService } from '../users/users.service';
import {
  ALLOWED_REACTIONS as ROOM_ALLOWED_REACTIONS,
  type AllowedReaction,
  type ControlMode,
  type PlaybackCommand,
  type PlaybackState,
  type ReactionBurst,
  type Room,
  type RoomChatMessage,
  type RoomMember,
  type RoomPlaybackPresence,
  type RoomTrack,
  type SkipMode,
  type SkipVoteState,
  type TrackReactionState,
} from './interfaces/room.interface';
import { normalizeSpotifyTrackInput } from './spotify-track';
import { RoomsPersistenceService } from './rooms-persistence.service';



export interface TrackEndedPayload {
  roomId: string;
  spotifyTrackId: string;
  playbackVersion: number;
}

@Injectable()
export class RoomsService implements OnModuleInit {
  private readonly logger = new Logger(RoomsService.name);

  private static readonly ROOM_CODE_LENGTH = 6;

  private static readonly ROOM_CODE_ALPHABET =
    'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  private static readonly HISTORY_LIMIT = 50;

  private static readonly CHAT_LIMIT = 100;

  private static readonly CHAT_RATE_LIMIT_MS = 1_000;

  private static readonly REACTION_RATE_LIMIT_MS = 650;

  private static readonly ALLOWED_REACTIONS:
    readonly AllowedReaction[] = ROOM_ALLOWED_REACTIONS;

  private readonly rooms = new Map<string, Room>();

  private readonly processedTransitions = new Map<
    string,
    Set<string>
  >();

  private readonly chatRateLimit = new Map<string, number>();

  private readonly reactionRateLimit = new Map<string, number>();

  private readonly persistenceWrites = new Map<string, Promise<void>>();

  constructor(
  private readonly spotifyService: SpotifyService,
  private readonly usersService: UsersService,
  private readonly roomsPersistence: RoomsPersistenceService,
) {}

  async onModuleInit(): Promise<void> {
    const persistedRooms =
      await this.roomsPersistence.loadRooms();

    for (const room of persistedRooms) {
      this.rooms.set(room.id, room);
    }
  }

  async createRoom(
    hostId: string,
    name: string,
  ): Promise<Room> {
    const now = Date.now();
    const room: Room = {
      id: randomUUID(),
      roomCode: this.createUniqueRoomCode(),
      name: name.trim(),
      hostId,
      controlMode: 'everyone',
      skipMode: 'vote',
      status: 'active',
      members: [hostId],
      memberProfiles: [
        await this.createRoomMember(hostId, hostId, true),
      ],
      connectedUserIds: [hostId],
      playbackPresence: [
        this.createPlaybackPresence(hostId),
      ],
      skipVote: this.createEmptySkipVote(null, null, 1),
      reactionState: this.createEmptyReactionState(null, null),
      chatMessages: [],
      participants: [hostId],
      queue: [],
      playlist: [],
      history: [],
      currentTrack: null,
      isPlaying: false,
      position: 0,
      playbackVersion: 0,
      activeTransitionId: null,
      lastUpdated: now,
      createdAt: new Date(),
      archivedAt: null,
    };

    await this.queuePersistRoom(room, true);
    this.rooms.set(room.id, room);

    return this.cloneRoom(room);
  }

  getRoom(roomId: string): Room {
    return this.cloneRoom(this.getStoredRoom(roomId));
  }

  getAllRooms(): Room[] {
    return Array.from(this.rooms.values()).map((room) =>
      this.cloneRoom(room),
    );
  }

  getMyRooms(userId: string): Room[] {
    return Array.from(this.rooms.values())
      .filter((room) => room.members.includes(userId))
      .map((room) => this.cloneRoom(room));
  }

  async joinRoom(
    roomCodeOrId: string,
    userId: string,
  ): Promise<Room> {
    const room = this.getRoomByCodeOrId(roomCodeOrId);

    this.assertActive(room);

    if (room.members.includes(userId)) {
      throw new BadRequestException(
        'Ya perteneces a esta sala.',
      );
    }

    room.members.push(userId);
    room.memberProfiles.push(
      await this.createRoomMember(userId, room.hostId, true),
    );
    room.playbackPresence.push(
      this.createPlaybackPresence(userId),
    );
    this.connectMember(room.id, userId);
    await this.queuePersistRoom(room, true);

    return this.cloneRoom(this.getStoredRoom(room.id));
  }

  enterRoom(roomId: string, userId: string): Room {
    const room = this.getStoredRoom(roomId);
    this.assertActive(room);
    this.assertMember(room, userId);

    this.connectMember(room.id, userId);

    return this.cloneRoom(this.getStoredRoom(room.id));
  }

  leaveRoom(
    roomId: string,
    userId: string,
  ): Room | null {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    this.disconnectMember(room.id, userId);

    return this.cloneRoom(this.getStoredRoom(room.id));
  }

  abandonRoom(
    roomId: string,
    userId: string,
  ): Room | null {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    this.disconnectMember(room.id, userId);

    const members = room.members.filter(
      (memberId) => memberId !== userId,
    );

    if (members.length === 0) {
      this.rooms.delete(roomId);
      this.queueDeleteRoom(roomId);
      return null;
    }

    const updatedRoom: Room = {
      ...room,
      members,
      memberProfiles: room.memberProfiles.filter(
        (member) => member.userId !== userId,
      ),
      playbackPresence: room.playbackPresence.filter(
        (presence) => presence.userId !== userId,
      ),
      participants: members,
      hostId:
        room.hostId === userId ? members[0] : room.hostId,
    };

    this.rooms.set(roomId, updatedRoom);
    this.queuePersistRoom(updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  removeDisconnectedUser(
    roomId: string,
    userId: string,
  ): Room | null {
    const room = this.rooms.get(roomId);

    if (!room) {
      return null;
    }

    this.disconnectMember(roomId, userId);

    return this.cloneRoom(this.getStoredRoom(roomId));
  }

  async addToQueue(
    roomId: string,
    userId: string,
    trackInput: string,
  ): Promise<Room> {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);
    const track = await this.resolveRoomTrack(
      userId,
      trackInput,
    );

    const updatedRoom = this.applyRoomUpdate(room, {
      queue: [...room.queue, track],
    });

    return this.cloneRoom(updatedRoom);
  }

  removeFromQueue(
    roomId: string,
    userId: string,
    index: number,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= room.queue.length
    ) {
      throw new BadRequestException(
        'La posicion indicada no existe en la cola.',
      );
    }

    const queue = [...room.queue];
    queue.splice(index, 1);

    return this.cloneRoom(
      this.applyRoomUpdate(room, { queue }),
    );
  }

  clearQueue(roomId: string, userId: string): Room {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);

    return this.cloneRoom(
      this.applyRoomUpdate(room, { queue: [] }),
    );
  }

  async addToPlaylist(
    roomId: string,
    userId: string,
    trackInput: string,
  ): Promise<Room> {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);
    const metadata = normalizeSpotifyTrackInput(trackInput);

    if (
      room.playlist.some(
        (track) =>
          track.spotifyTrackId === metadata.spotifyTrackId,
      )
    ) {
      throw new BadRequestException(
        'La cancion ya esta en la playlist.',
      );
    }

    const track = await this.resolveRoomTrack(
      userId,
      trackInput,
    );

    return this.cloneRoom(
      this.applyRoomUpdate(room, {
        playlist: [...room.playlist, track],
      }),
    );
  }

  removeFromPlaylist(
    roomId: string,
    userId: string,
    trackId: string,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);

    return this.cloneRoom(
      this.applyRoomUpdate(room, {
        playlist: room.playlist.filter(
          (track) => track.id !== trackId,
        ),
      }),
    );
  }

  addPlaylistTrackToQueue(
    roomId: string,
    userId: string,
    trackId: string,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);
    const track = room.playlist.find(
      (playlistTrack) => playlistTrack.id === trackId,
    );

    if (!track) {
      throw new NotFoundException('La cancion no existe.');
    }

    return this.cloneRoom(
      room.currentTrack
        ? this.applyRoomUpdate(room, {
            queue: [...room.queue, this.cloneTrack(track)],
          })
        : this.applyRoomUpdate(room, {
            queue: [this.cloneTrack(track)],
          }),
    );
  }

  addPlaylistToQueue(
    roomId: string,
    userId: string,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertCanModifyQueue(room, userId);

    if (room.playlist.length === 0) {
      throw new BadRequestException(
        'No hay canciones en la playlist.',
      );
    }

    return this.cloneRoom(
      this.applyRoomUpdate(room, {
        queue: [
          ...room.queue,
          ...room.playlist.map((track) =>
            this.cloneTrack(track),
          ),
        ],
      }),
    );
  }

  setControlMode(
    roomId: string,
    userId: string,
    controlMode: ControlMode,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertHost(room, userId);

    return this.cloneRoom(
      this.applyRoomUpdate(room, { controlMode }),
    );
  }

  setSkipMode(
    roomId: string,
    userId: string,
    skipMode: SkipMode,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertHost(room, userId);

    return this.cloneRoom(
      this.applyRoomUpdate(room, {
        skipMode,
        skipVote: this.createSkipVoteForRoom(room, []),
      }),
    );
  }

  updatePlaybackPresence(
    roomId: string,
    userId: string,
    presence: Omit<RoomPlaybackPresence, 'userId'>,
  ): Room {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    if (!room.connectedUserIds.includes(userId)) {
      throw new ForbiddenException(
        'Debes entrar a la sala antes de sincronizar tu reproductor.',
      );
    }

    const updatedPresence: RoomPlaybackPresence = {
      userId,
      playerReady: presence.playerReady,
      followingRoomPlayback: presence.followingRoomPlayback,
      synchronizedPlaybackVersion:
        presence.synchronizedPlaybackVersion,
    };

    return this.cloneRoom(
      this.applyRoomUpdate(room, {
        playbackPresence: [
          ...room.playbackPresence.filter(
            (item) => item.userId !== userId,
          ),
          updatedPresence,
        ],
      }),
    );
  }

  toggleSkipVote(
    roomId: string,
    userId: string,
    spotifyTrackId: string,
    playbackVersion: number,
  ): {
    room: Room;
    playbackState: PlaybackState | null;
  } {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    if (!room.connectedUserIds.includes(userId)) {
      throw new ForbiddenException(
        'Debes entrar a la sala antes de votar.',
      );
    }

    if (!room.currentTrack) {
      throw new BadRequestException(
        'No hay ninguna cancion activa.',
      );
    }

    if (
      room.currentTrack.spotifyTrackId !== spotifyTrackId ||
      room.playbackVersion !== playbackVersion
    ) {
      throw new BadRequestException(
        'La cancion cambio; el voto ya no es valido.',
      );
    }

    const currentVote = this.getCurrentSkipVote(room);

    if (currentVote.locked) {
      throw new BadRequestException(
        'La transicion ya fue procesada.',
      );
    }

    const votes = currentVote.votes.includes(userId)
      ? currentVote.votes.filter((voteUserId) => voteUserId !== userId)
      : [...currentVote.votes, userId];

    const eligibleConnectedUsers =
      this.getEligibleConnectedUsers(room);
    const requiredVotes =
      this.getRequiredSkipVotes(eligibleConnectedUsers.length);
    const skipVote: SkipVoteState =
      this.createSkipVoteState(
        room.currentTrack.spotifyTrackId,
        room.playbackVersion,
        votes,
        requiredVotes,
        false,
        room,
      );

    const votedRoom = this.applyRoomUpdate(room, {
      skipVote,
    });

    if (votes.length < requiredVotes) {
      return {
        room: this.cloneRoom(votedRoom),
        playbackState: null,
      };
    }

    const lockedRoom = this.applyRoomUpdate(votedRoom, {
      skipVote: {
        ...skipVote,
        locked: true,
      },
    });
    const advancedRoom = this.advanceStoredRoom(
      lockedRoom,
      'system',
    );

    return {
      room: this.cloneRoom(advancedRoom),
      playbackState: this.toPlaybackState(
        advancedRoom,
        'system',
      ),
    };
  }

  sendChatMessage(
    roomId: string,
    userId: string,
    rawMessage: string,
  ): RoomChatMessage {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    if (!room.connectedUserIds.includes(userId)) {
      throw new ForbiddenException(
        'Debes entrar a la sala antes de enviar mensajes.',
      );
    }

    const message = rawMessage.trim();

    if (!message) {
      throw new BadRequestException('El mensaje esta vacio.');
    }

    if (message.length > 500) {
      throw new BadRequestException(
        'El mensaje supera los 500 caracteres.',
      );
    }

    this.assertChatRateLimit(roomId, userId);

    const member = this.getMemberProfile(room, userId);
    const chatMessage: RoomChatMessage = {
      id: randomUUID(),
      roomId,
      userId,
      displayName: member.displayName,
      avatarUrl: member.avatarUrl,
      message,
      sentAt: new Date(),
    };

    this.applyRoomUpdate(room, {
      chatMessages: [
        ...room.chatMessages,
        chatMessage,
      ].slice(-RoomsService.CHAT_LIMIT),
    });

    return this.cloneChatMessage(chatMessage);
  }

  getChatHistory(
    roomId: string,
    userId: string,
  ): RoomChatMessage[] {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    return room.chatMessages.map((message) =>
      this.cloneChatMessage(message),
    );
  }

  setReaction(
    roomId: string,
    userId: string,
    spotifyTrackId: string,
    playbackVersion: number,
    reaction: AllowedReaction,
  ): {
    state: TrackReactionState;
    burst: ReactionBurst | null;
  } {
    const room = this.getStoredRoom(roomId);
    this.assertMember(room, userId);

    if (!room.connectedUserIds.includes(userId)) {
      throw new ForbiddenException(
        'Debes entrar a la sala antes de reaccionar.',
      );
    }

    if (!room.currentTrack) {
      throw new BadRequestException(
        'No puedes reaccionar porque no hay una cancion activa.',
      );
    }

    if (!RoomsService.ALLOWED_REACTIONS.includes(reaction)) {
      throw new BadRequestException('La reaccion no es valida.');
    }

    if (
      room.currentTrack.spotifyTrackId !== spotifyTrackId ||
      room.playbackVersion !== playbackVersion
    ) {
      throw new BadRequestException(
        'La cancion cambio; la reaccion ya no es valida.',
      );
    }

    this.assertReactionRateLimit(roomId, userId);

    const currentState = this.getCurrentReactionState(room);
    const existingReaction =
      currentState.reactionsByUser[userId];
    const reactionsByUser = {
      ...currentState.reactionsByUser,
    };

    let burst: ReactionBurst | null = null;

    if (existingReaction === reaction) {
      delete reactionsByUser[userId];
    } else {
      reactionsByUser[userId] = reaction;
      burst = {
        id: randomUUID(),
        roomId,
        spotifyTrackId,
        playbackVersion,
        reaction,
        displayName:
          this.getMemberProfile(room, userId).displayName,
        createdAt: new Date(),
      };
    }

    const reactionState = this.createReactionState(
      spotifyTrackId,
      playbackVersion,
      reactionsByUser,
      room,
    );

    this.applyRoomUpdate(room, { reactionState });

    return {
      state: this.cloneReactionState(reactionState),
      burst: burst ? this.cloneReactionBurst(burst) : null,
    };
  }

  archiveRoom(roomId: string, userId: string): Room {
    const room = this.getStoredRoom(roomId);
    this.assertHost(room, userId);

    return this.cloneRoom(
      this.applyRoomUpdate(room, {
        status: 'archived',
        archivedAt: new Date(),
      }),
    );
  }

  deleteRoom(roomId: string, userId: string): Room {
    const room = this.getStoredRoom(roomId);
    this.assertHost(room, userId);
    this.rooms.delete(roomId);
    this.queueDeleteRoom(roomId);

    return this.cloneRoom(room);
  }

  controlPlayback(
    roomId: string,
    userId: string,
    command:
      | { action: 'play' }
      | { action: 'pause' }
      | { action: 'seek'; position: number },
  ): PlaybackState {
    const room = this.getStoredRoom(roomId);
    this.assertCanControlPlayback(room, userId);

    const updatedRoom = this.applyPlaybackUpdate(room, {
      isPlaying:
        command.action === 'play'
          ? true
          : command.action === 'pause'
            ? false
            : room.isPlaying,
      position:
        command.action === 'seek'
          ? Math.max(0, command.position)
          : room.position,
    });

    return this.toPlaybackState(updatedRoom, userId);
  }

  startPlayback(
    roomId: string,
    userId: string,
  ): PlaybackState {
    const room = this.getStoredRoom(roomId);
    this.assertCanControlPlayback(room, userId);

    if (room.currentTrack) {
      const updatedRoom = this.applyPlaybackUpdate(room, {
        isPlaying: true,
        position: 0,
      });

      return this.toPlaybackState(updatedRoom, userId);
    }

    if (room.queue.length === 0) {
      throw new BadRequestException(
        'No hay canciones en cola.',
      );
    }

    const [currentTrack, ...queue] = room.queue;
    const updatedRoom = this.applyPlaybackUpdate(room, {
      currentTrack,
      queue,
      isPlaying: true,
      position: 0,
      activeTransitionId: null,
    });

    return this.toPlaybackState(updatedRoom, userId);
  }

  nextTrack(roomId: string, userId: string): PlaybackState {
    const room = this.getStoredRoom(roomId);
    this.assertCanControlPlayback(room, userId);

    return this.toPlaybackState(
      this.advanceStoredRoom(room, userId),
      userId,
    );
  }

  previousTrack(
    roomId: string,
    userId: string,
  ): PlaybackState {
    const room = this.getStoredRoom(roomId);
    this.assertCanControlPlayback(room, userId);

    if (room.history.length === 0) {
      throw new BadRequestException(
        'No hay una cancion anterior.',
      );
    }

    const previousTrack =
      room.history[room.history.length - 1];
    const history = room.history.slice(0, -1);
    const queue = room.currentTrack
      ? [room.currentTrack, ...room.queue]
      : room.queue;

    const updatedRoom = this.applyPlaybackUpdate(room, {
      currentTrack: previousTrack,
      queue,
      history,
      position: 0,
      isPlaying: true,
      activeTransitionId: null,
    });

    return this.toPlaybackState(updatedRoom, userId);
  }

  processTrackEnded(
    userId: string,
    payload: TrackEndedPayload,
  ): PlaybackState {
    const room = this.getStoredRoom(payload.roomId);
    this.assertMember(room, userId);

    if (!room.connectedUserIds.includes(userId)) {
      throw new ForbiddenException(
        'No estas conectado a esta sala.',
      );
    }

    const transitionId = `${payload.spotifyTrackId}:${payload.playbackVersion}`;
    const processedRoomTransitions =
      this.processedTransitions.get(room.id) ??
      new Set<string>();

    if (processedRoomTransitions.has(transitionId)) {
      throw new BadRequestException(
        'La transicion ya fue procesada.',
      );
    }

    if (!room.currentTrack) {
      throw new BadRequestException(
        'No hay mas canciones en cola.',
      );
    }

    if (
      room.currentTrack.spotifyTrackId !==
        payload.spotifyTrackId ||
      room.playbackVersion !== payload.playbackVersion
    ) {
      throw new BadRequestException(
        'El estado de reproduccion cambio; vuelve a intentarlo.',
      );
    }

    if (room.activeTransitionId === transitionId) {
      throw new BadRequestException(
        'La transicion ya fue procesada.',
      );
    }

    processedRoomTransitions.add(transitionId);
    this.processedTransitions.set(
      room.id,
      processedRoomTransitions,
    );

    const transitionRoom = {
      ...room,
      activeTransitionId: transitionId,
    };
    this.rooms.set(room.id, transitionRoom);

    return this.toPlaybackState(
      this.advanceStoredRoom(transitionRoom, 'system'),
      'system',
    );
  }

  setPlaybackState(
    roomId: string,
    userId: string,
    isPlaying: boolean,
    position: number,
    trackUri: string | null,
  ): PlaybackState {
    const room = this.getStoredRoom(roomId);
    this.assertCanControlPlayback(room, userId);

    const currentTrack =
      trackUri && room.currentTrack?.uri === trackUri
        ? room.currentTrack
        : room.currentTrack;

    const updatedRoom = this.applyPlaybackUpdate(room, {
      isPlaying,
      position: Math.max(0, position),
      currentTrack,
    });

    return this.toPlaybackState(updatedRoom, userId);
  }

  getPlaybackState(
    roomId: string,
    senderId: string | 'system' = 'system',
  ): PlaybackState {
    return this.toPlaybackState(
      this.getStoredRoom(roomId),
      senderId,
    );
  }

  toPlaybackCommand(
    playbackState: PlaybackState,
  ): PlaybackCommand {
    return {
      roomId: playbackState.roomId,
      action: playbackState.trackUri
        ? playbackState.isPlaying
          ? 'play_track'
          : 'pause'
        : 'stop',
      trackUri: playbackState.trackUri,
      positionMs: playbackState.position,
      playbackVersion: playbackState.playbackVersion,
      transitionId: `${playbackState.roomId}:${playbackState.playbackVersion}:${playbackState.trackUri ?? 'none'}`,
    };
  }

  private async resolveRoomTrack(
    userId: string,
    trackInput: string,
  ): Promise<RoomTrack> {
    const normalized =
      normalizeSpotifyTrackInput(trackInput);
    const metadata = await this.getTrackMetadata(
      userId,
      normalized.spotifyTrackId,
    );

    return {
      id: randomUUID(),
      spotifyTrackId: metadata.spotifyTrackId,
      uri: metadata.uri,
      name: metadata.name,
      artists: [...metadata.artists],
      albumName: metadata.albumName,
      imageUrl: metadata.imageUrl,
      durationMs: metadata.durationMs,
      addedByUserId: userId,
      addedByDisplayName: await this.getUserDisplayName(userId),
      addedAt: new Date(),
    };
  }

  private async getTrackMetadata(
    userId: string,
    spotifyTrackId: string,
  ): Promise<SpotifyTrackMetadata> {
    if (!this.spotifyService) {
      throw new BadRequestException(
        'No se pudo obtener la informacion de la cancion en Spotify.',
      );
    }

    return this.spotifyService.getTrackMetadata(
      userId,
      spotifyTrackId,
    );
  }

  private advanceStoredRoom(
    room: Room,
    senderId: string | 'system',
  ): Room {
    const [nextTrack, ...remainingQueue] = room.queue;
    const history = room.currentTrack
      ? this.pushHistory(room.history, room.currentTrack)
      : room.history;

    const updatedRoom = this.applyPlaybackUpdate(room, {
      currentTrack: nextTrack ?? null,
      queue: remainingQueue,
      history,
      position: 0,
      isPlaying: Boolean(nextTrack),
      activeTransitionId: null,
    });

    if (!updatedRoom.currentTrack) {
      updatedRoom.isPlaying = false;
      this.rooms.set(updatedRoom.id, updatedRoom);
      this.queuePersistRoom(updatedRoom);
    }

    return updatedRoom;
  }

  private getStoredRoom(roomId: string): Room {
    const room = this.rooms.get(roomId);

    if (!room) {
      throw new NotFoundException('La sala no existe.');
    }

    return room;
  }

  private getRoomByCodeOrId(roomCodeOrId: string): Room {
    const normalized = roomCodeOrId.trim();

    if (!normalized) {
      throw new BadRequestException('Codigo invalido.');
    }

    const roomById =
      this.rooms.get(normalized) ??
      this.rooms.get(normalized.toLowerCase());

    if (roomById) {
      return roomById;
    }

    const roomByCode = Array.from(
      this.rooms.values(),
    ).find(
      (room) =>
        room.roomCode === normalized.toUpperCase(),
    );

    if (!roomByCode) {
      throw new NotFoundException('La sala no existe.');
    }

    return roomByCode;
  }

  private connectMember(
    roomId: string,
    userId: string,
  ): void {
    const room = this.getStoredRoom(roomId);

    if (!room.members.includes(userId)) {
      throw new ForbiddenException(
        'No perteneces a esta sala.',
      );
    }

    if (room.connectedUserIds.includes(userId)) {
      this.ensurePlaybackPresence(roomId, userId);
      this.refreshMemberProfiles(roomId);
      return;
    }

    this.rooms.set(roomId, {
      ...room,
      connectedUserIds: [
        ...room.connectedUserIds,
        userId,
      ],
      playbackPresence: this.ensurePresenceList(room, userId),
    });
    this.refreshMemberProfiles(roomId);
  }

  private disconnectMember(
    roomId: string,
    userId: string,
  ): void {
    const room = this.getStoredRoom(roomId);

    this.rooms.set(roomId, {
      ...room,
      connectedUserIds: room.connectedUserIds.filter(
        (connectedUserId) => connectedUserId !== userId,
      ),
      playbackPresence: this.markPlaybackPresenceDisconnected(
        room,
        userId,
      ),
    });
    this.refreshMemberProfiles(roomId);
  }

  private assertActive(room: Room): void {
    if (room.status === 'archived') {
      throw new ForbiddenException(
        'La sala esta archivada.',
      );
    }
  }

  private assertMember(room: Room, userId: string): void {
    if (!room.members.includes(userId)) {
      throw new ForbiddenException(
        'No perteneces a esta sala.',
      );
    }
  }

  private assertHost(room: Room, userId: string): void {
    if (room.hostId !== userId) {
      throw new ForbiddenException(
        'No tienes permiso para controlar la reproduccion.',
      );
    }
  }

  private assertCanControlPlayback(
    room: Room,
    userId: string,
  ): void {
    this.assertMember(room, userId);

    if (
      room.controlMode === 'host_only' &&
      room.hostId !== userId
    ) {
      throw new ForbiddenException(
        'No tienes permiso para controlar la reproduccion.',
      );
    }
  }

  private assertCanModifyQueue(
    room: Room,
    userId: string,
  ): void {
    this.assertCanControlPlayback(room, userId);
  }

  private applyPlaybackUpdate(
    room: Room,
    update: Partial<Room>,
  ): Room {
    const nextPlaybackVersion = room.playbackVersion + 1;
    const nextCurrentTrack =
      update.currentTrack === undefined
        ? room.currentTrack
        : update.currentTrack;

    return this.applyRoomUpdate(room, {
      ...update,
      playbackVersion: nextPlaybackVersion,
      lastUpdated: Date.now(),
      skipVote: this.createEmptySkipVote(
        nextCurrentTrack?.spotifyTrackId ?? null,
        nextPlaybackVersion,
        this.getRequiredSkipVotes(
          this.getEligibleConnectedUsers(room).length,
        ),
      ),
      reactionState: this.createEmptyReactionState(
        nextCurrentTrack?.spotifyTrackId ?? null,
        nextPlaybackVersion,
      ),
    });
  }

  private applyRoomUpdate(
    room: Room,
    update: Partial<Room>,
  ): Room {
    const updatedRoom: Room = {
      ...room,
      ...update,
    };

    this.rooms.set(room.id, updatedRoom);
    this.queuePersistRoom(updatedRoom);

    return updatedRoom;
  }

  private queuePersistRoom(
    room: Room,
    throwOnError = false,
  ): Promise<void> {
    const previousWrite =
      this.persistenceWrites.get(room.id) ?? Promise.resolve();
    const roomSnapshot = this.cloneRoom(room);
    const nextWrite = previousWrite
      .catch(() => undefined)
      .then(() =>
        this.roomsPersistence.saveRoom(roomSnapshot),
      )
      .catch((error: unknown) => {
        this.logger.error(
          `No se pudo persistir la sala ${room.id}.`,
          error instanceof Error ? error.stack : undefined,
        );

        if (throwOnError) {
          throw error;
        }
      });

    this.persistenceWrites.set(room.id, nextWrite);

    return nextWrite;
  }

  private queueDeleteRoom(roomId: string): void {
    const previousWrite =
      this.persistenceWrites.get(roomId) ?? Promise.resolve();
    const nextWrite = previousWrite
      .catch(() => undefined)
      .then(() => this.roomsPersistence.deleteRoom(roomId))
      .catch((error: unknown) => {
        this.logger.error(
          `No se pudo eliminar la sala ${roomId}.`,
          error instanceof Error ? error.stack : undefined,
        );
      });

    this.persistenceWrites.set(roomId, nextWrite);
  }

  private toPlaybackState(
    room: Room,
    senderId: string | 'system',
  ): PlaybackState {
    return {
      roomId: room.id,
      playbackVersion: room.playbackVersion,
      trackUri: room.currentTrack?.uri ?? null,
      track: room.currentTrack
        ? this.cloneTrack(room.currentTrack)
        : null,
      isPlaying: room.isPlaying,
      position: room.position,
      lastUpdated: room.lastUpdated,
      senderId,
    };
  }

  private cloneRoom(room: Room): Room {
    return {
      ...room,
      members: [...room.members],
      memberProfiles: room.memberProfiles.map((member) => ({
        ...member,
      })),
      connectedUserIds: [...room.connectedUserIds],
      playbackPresence: room.playbackPresence.map(
        (presence) => ({ ...presence }),
      ),
      skipVote: this.cloneSkipVoteState(room.skipVote),
      reactionState: this.cloneReactionState(
        room.reactionState,
      ),
      chatMessages: room.chatMessages.map((message) =>
        this.cloneChatMessage(message),
      ),
      participants: [...room.members],
      queue: room.queue.map((track) =>
        this.cloneTrack(track),
      ),
      playlist: room.playlist.map((track) =>
        this.cloneTrack(track),
      ),
      history: room.history.map((track) =>
        this.cloneTrack(track),
      ),
      currentTrack: room.currentTrack
        ? this.cloneTrack(room.currentTrack)
        : null,
      createdAt: new Date(room.createdAt),
      archivedAt: room.archivedAt
        ? new Date(room.archivedAt)
        : null,
    };
  }

  private cloneTrack(track: RoomTrack): RoomTrack {
    return {
      ...track,
      artists: [...track.artists],
      addedAt: new Date(track.addedAt),
    };
  }

  private createPlaybackPresence(
    userId: string,
  ): RoomPlaybackPresence {
    return {
      userId,
      playerReady: false,
      followingRoomPlayback: false,
      synchronizedPlaybackVersion: null,
    };
  }

  private ensurePresenceList(
    room: Room,
    userId: string,
  ): RoomPlaybackPresence[] {
    if (
      room.playbackPresence.some(
        (presence) => presence.userId === userId,
      )
    ) {
      return room.playbackPresence;
    }

    return [
      ...room.playbackPresence,
      this.createPlaybackPresence(userId),
    ];
  }

  private ensurePlaybackPresence(
    roomId: string,
    userId: string,
  ): void {
    const room = this.getStoredRoom(roomId);
    const playbackPresence =
      this.ensurePresenceList(room, userId);

    if (playbackPresence !== room.playbackPresence) {
      this.rooms.set(roomId, {
        ...room,
        playbackPresence,
      });
    }
  }

  private markPlaybackPresenceDisconnected(
    room: Room,
    userId: string,
  ): RoomPlaybackPresence[] {
    return this.ensurePresenceList(room, userId).map(
      (presence) =>
        presence.userId === userId
          ? {
              ...presence,
              playerReady: false,
              followingRoomPlayback: false,
              synchronizedPlaybackVersion: null,
            }
          : presence,
    );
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

  private createSkipVoteForRoom(
    room: Room,
    votes: string[],
  ): SkipVoteState {
    return this.createSkipVoteState(
      room.currentTrack?.spotifyTrackId ?? null,
      room.currentTrack ? room.playbackVersion : null,
      votes,
      this.getRequiredSkipVotes(
        this.getEligibleConnectedUsers(room).length,
      ),
      false,
      room,
    );
  }

  private getCurrentSkipVote(room: Room): SkipVoteState {
    if (
      room.skipVote.spotifyTrackId ===
        room.currentTrack?.spotifyTrackId &&
      room.skipVote.playbackVersion === room.playbackVersion
    ) {
      return room.skipVote;
    }

    return this.createSkipVoteForRoom(room, []);
  }

  private createSkipVoteState(
    spotifyTrackId: string | null,
    playbackVersion: number | null,
    votes: string[],
    requiredVotes: number,
    locked: boolean,
    room: Room,
  ): SkipVoteState {
    const uniqueVotes = Array.from(new Set(votes)).filter(
      (voteUserId) =>
        room.connectedUserIds.includes(voteUserId),
    );

    return {
      spotifyTrackId,
      playbackVersion,
      votes: uniqueVotes,
      voterProfiles: uniqueVotes.map((voteUserId) => {
        const member = this.getMemberProfile(
          room,
          voteUserId,
        );

        return {
          userId: voteUserId,
          displayName: member.displayName,
          avatarUrl: member.avatarUrl,
        };
      }),
      requiredVotes,
      locked,
    };
  }

  private getEligibleConnectedUsers(room: Room): string[] {
    return Array.from(new Set(room.connectedUserIds)).filter(
      (userId) => room.members.includes(userId),
    );
  }

  private getRequiredSkipVotes(
    eligibleConnectedUsers: number,
  ): number {
    return Math.floor(eligibleConnectedUsers / 2) + 1;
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

  private getCurrentReactionState(
    room: Room,
  ): TrackReactionState {
    if (
      room.reactionState.spotifyTrackId ===
        room.currentTrack?.spotifyTrackId &&
      room.reactionState.playbackVersion ===
        room.playbackVersion
    ) {
      return room.reactionState;
    }

    return this.createEmptyReactionState(
      room.currentTrack?.spotifyTrackId ?? null,
      room.currentTrack ? room.playbackVersion : null,
    );
  }

  private createReactionState(
    spotifyTrackId: string,
    playbackVersion: number,
    reactionsByUser: Record<string, AllowedReaction>,
    room: Room,
  ): TrackReactionState {
    const counts = RoomsService.ALLOWED_REACTIONS.map(
      (allowedReaction) => {
        const users = Object.entries(reactionsByUser)
          .filter(
            ([, userReaction]) =>
              userReaction === allowedReaction,
          )
          .map(([reactionUserId]) => {
            const member = this.getMemberProfile(
              room,
              reactionUserId,
            );

            return {
              userId: reactionUserId,
              displayName: member.displayName,
              avatarUrl: member.avatarUrl,
            };
          });

        return {
          reaction: allowedReaction,
          count: users.length,
          users,
        };
      },
    ).filter((count) => count.count > 0);

    return {
      spotifyTrackId,
      playbackVersion,
      reactionsByUser,
      counts,
    };
  }

  private cloneSkipVoteState(
    skipVote: SkipVoteState,
  ): SkipVoteState {
    return {
      ...skipVote,
      votes: [...skipVote.votes],
      voterProfiles: skipVote.voterProfiles.map(
        (voter) => ({ ...voter }),
      ),
    };
  }

  private cloneReactionState(
    reactionState: TrackReactionState,
  ): TrackReactionState {
    return {
      ...reactionState,
      reactionsByUser: {
        ...reactionState.reactionsByUser,
      },
      counts: reactionState.counts.map((count) => ({
        ...count,
        users: count.users.map((user) => ({ ...user })),
      })),
    };
  }

  private cloneChatMessage(
    message: RoomChatMessage,
  ): RoomChatMessage {
    return {
      ...message,
      sentAt: new Date(message.sentAt),
    };
  }

  private cloneReactionBurst(
    burst: ReactionBurst,
  ): ReactionBurst {
    return {
      ...burst,
      createdAt: new Date(burst.createdAt),
    };
  }

  private getMemberProfile(
    room: Room,
    userId: string,
  ): RoomMember {
    return (
      room.memberProfiles.find(
        (member) => member.userId === userId,
      ) ?? {
        userId,
        displayName: 'Usuario de Spotify',
        avatarUrl: null,
        role: userId === room.hostId ? 'host' : 'member',
        isConnected: room.connectedUserIds.includes(userId),
      }
    );
  }

  private assertChatRateLimit(
    roomId: string,
    userId: string,
  ): void {
    const key = `${roomId}:${userId}`;
    const now = Date.now();
    const lastSentAt = this.chatRateLimit.get(key) ?? 0;

    if (now - lastSentAt < RoomsService.CHAT_RATE_LIMIT_MS) {
      throw new BadRequestException(
        'Estas enviando mensajes demasiado rapido.',
      );
    }

    this.chatRateLimit.set(key, now);
  }

  private assertReactionRateLimit(
    roomId: string,
    userId: string,
  ): void {
    const key = `${roomId}:${userId}`;
    const now = Date.now();
    const lastReactionAt =
      this.reactionRateLimit.get(key) ?? 0;

    if (
      now - lastReactionAt <
      RoomsService.REACTION_RATE_LIMIT_MS
    ) {
      throw new BadRequestException(
        'Estas reaccionando demasiado rapido.',
      );
    }

    this.reactionRateLimit.set(key, now);
  }

  private async createRoomMember(
    userId: string,
    hostId: string,
    isConnected: boolean,
  ): Promise<RoomMember> {
    return {
      userId,
      displayName: await this.getUserDisplayName(userId),
      avatarUrl: null,
      role: userId === hostId ? 'host' : 'member',
      isConnected,
    };
  }

  private async getUserDisplayName(
    userId: string,
  ): Promise<string> {
    const user = await this.usersService?.findById(userId);

    return user?.displayName?.trim() || 'Usuario de Spotify';
  }

  private refreshMemberProfiles(roomId: string): void {
    const room = this.rooms.get(roomId);

    if (!room) {
      return;
    }

    this.rooms.set(roomId, {
      ...room,
      memberProfiles: room.memberProfiles.map((member) => ({
        ...member,
        role:
          member.userId === room.hostId ? 'host' : 'member',
        isConnected: room.connectedUserIds.includes(
          member.userId,
        ),
      })),
    });
  }

  private pushHistory(
    history: RoomTrack[],
    track: RoomTrack,
  ): RoomTrack[] {
    const dedupedHistory = history.filter(
      (historyTrack) => historyTrack.id !== track.id,
    );

    return [...dedupedHistory, this.cloneTrack(track)].slice(
      -RoomsService.HISTORY_LIMIT,
    );
  }

  private createUniqueRoomCode(): string {
    let roomCode = this.createRoomCode();

    while (
      Array.from(this.rooms.values()).some(
        (room) => room.roomCode === roomCode,
      )
    ) {
      roomCode = this.createRoomCode();
    }

    return roomCode;
  }

  private createRoomCode(): string {
    let code = '';

    for (
      let index = 0;
      index < RoomsService.ROOM_CODE_LENGTH;
      index += 1
    ) {
      code +=
        RoomsService.ROOM_CODE_ALPHABET[
          randomInt(
            RoomsService.ROOM_CODE_ALPHABET.length,
          )
        ];
    }

    return code;
  }
}
