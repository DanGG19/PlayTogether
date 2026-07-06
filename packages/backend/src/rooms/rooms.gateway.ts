import {
  Logger,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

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

import { AddToQueueDto } from './dto/add-to-queue.dto';
import { CreateRoomDto } from './dto/create-room.dto';
import { JoinRoomDto } from './dto/join-room.dto';
import { LeaveRoomDto } from './dto/leave-room.dto';
import { PlaybackControlDto } from './dto/playback-control.dto';
import { RemoveFromQueueDto } from './dto/remove-from-queue.dto';
import { RoomsService } from './rooms.service';

@WebSocketGateway({
  namespace: '/rooms',

  cors: {
    origin: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ],
    credentials: true,
  },
})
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

  @WebSocketServer()
  server!: Namespace;

  constructor(
    private readonly roomsService: RoomsService,
  ) {}

  /**
   * Se ejecuta cuando un cliente se conecta
   * al namespace /rooms.
   */
  handleConnection(client: Socket): void {
    this.logger.log(
      `Cliente conectado a /rooms: ${client.id}`,
    );

    // Envía al nuevo cliente la lista actual de salas.
    client.emit(
      'rooms-updated',
      this.roomsService.getAllRooms(),
    );
  }

  /**
   * Se ejecuta cuando un cliente se desconecta.
   */
  handleDisconnect(client: Socket): void {
    this.logger.log(
      `Cliente desconectado de /rooms: ${client.id}`,
    );
  }

  /**
   * Crea una nueva sala y une al creador.
   */
  @SubscribeMessage('create-room')
  async handleCreateRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: CreateRoomDto,
  ): Promise<void> {
    const room = this.roomsService.createRoom(
      payload.hostId,
      payload.name,
    );

    await client.join(room.id);

    // Respuesta directa al creador.
    client.emit('room-created', room);

    // Actualiza la lista para todos los usuarios.
    this.server.emit(
      'rooms-updated',
      this.roomsService.getAllRooms(),
    );

    this.logger.log(
      `Sala creada: ${room.id} por ${room.hostId}`,
    );
  }

  /**
   * Une un usuario a una sala existente.
   */
  @SubscribeMessage('join-room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomDto,
  ): Promise<void> {
    const room = this.roomsService.joinRoom(
      payload.roomId,
      payload.userId,
    );

    await client.join(room.id);

    // Confirma al usuario que entró.
    client.emit('room-joined', room);

    // Actualiza a quienes están dentro de la sala.
    this.server
      .to(room.id)
      .emit('room-updated', room);

    // Actualiza la lista general.
    this.server.emit(
      'rooms-updated',
      this.roomsService.getAllRooms(),
    );

    this.logger.log(
      `Usuario ${payload.userId} entró a ${room.id}`,
    );
  }

  /**
   * Retira un usuario de su sala.
   */
  @SubscribeMessage('leave-room')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: LeaveRoomDto,
  ): Promise<void> {
    const room = this.roomsService.leaveRoom(
      payload.roomId,
      payload.userId,
    );

    await client.leave(payload.roomId);

    // Si no quedaron participantes,
    // el servicio elimina la sala.
    if (room === null) {
      this.server.emit('room-deleted', {
        roomId: payload.roomId,
      });

      this.server.emit(
        'rooms-updated',
        this.roomsService.getAllRooms(),
      );

      this.logger.log(
        `Sala eliminada por quedar vacía: ${payload.roomId}`,
      );

      return;
    }

    // Informa el nuevo estado a los participantes restantes.
    this.server
      .to(room.id)
      .emit('room-updated', room);

    this.server.emit(
      'rooms-updated',
      this.roomsService.getAllRooms(),
    );

    this.logger.log(
      `Usuario ${payload.userId} salió de ${room.id}`,
    );
  }

  /**
   * Agrega una pista de Spotify a la cola.
   */
  @SubscribeMessage('add-to-queue')
  handleAddToQueue(
    @MessageBody() payload: AddToQueueDto,
  ): void {
    const room = this.roomsService.addToQueue(
      payload.roomId,
      payload.trackUri,
    );

    this.server
      .to(room.id)
      .emit('room-updated', room);
  }

  /**
   * Elimina una pista de la cola por su índice.
   */
  @SubscribeMessage('remove-from-queue')
  handleRemoveFromQueue(
    @MessageBody() payload: RemoveFromQueueDto,
  ): void {
    const room =
      this.roomsService.removeFromQueue(
        payload.roomId,
        payload.index,
      );

    this.server
      .to(room.id)
      .emit('room-updated', room);
  }

  /**
   * Actualiza reproducción, posición
   * y canción actual de la sala.
   */
  @SubscribeMessage('playback-control')
  handlePlaybackControl(
    @MessageBody() payload: PlaybackControlDto,
  ): void {
    const room =
      this.roomsService.setPlaybackState(
        payload.roomId,
        payload.isPlaying,
        payload.position ?? 0,
        payload.trackUri,
      );

    this.server
      .to(room.id)
      .emit('playback-state', {
        roomId: room.id,
        isPlaying: room.isPlaying,
        position: room.position,
        currentTrack: room.currentTrack,
      });
  }
}