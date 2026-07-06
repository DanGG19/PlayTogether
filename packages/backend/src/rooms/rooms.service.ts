import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { Room } from './interfaces/room.interface';

@Injectable()
export class RoomsService {
  private readonly rooms = new Map<string, Room>();

  createRoom(hostId: string, name: string): Room {
    const room: Room = {
      id: randomUUID(),
      name: name.trim(),
      hostId,
      participants: [hostId],
      queue: [],
      currentTrack: null,
      isPlaying: false,
      position: 0,
      createdAt: new Date(),
    };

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

  joinRoom(roomId: string, userId: string): Room {
    const room = this.getStoredRoom(roomId);

    if (room.participants.includes(userId)) {
      return this.cloneRoom(room);
    }

    const updatedRoom: Room = {
      ...room,
      participants: [...room.participants, userId],
    };

    this.rooms.set(roomId, updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  leaveRoom(
    roomId: string,
    userId: string,
  ): Room | null {
    const room = this.getStoredRoom(roomId);

    if (!room.participants.includes(userId)) {
      throw new BadRequestException(
        'El usuario no pertenece a esta sala.',
      );
    }

    const participants = room.participants.filter(
      (participantId) => participantId !== userId,
    );

    if (participants.length === 0) {
      this.rooms.delete(roomId);
      return null;
    }

    const updatedRoom: Room = {
      ...room,
      participants,

      // Si el host salió, el siguiente participante
      // se convierte en el nuevo host.
      hostId:
        room.hostId === userId
          ? participants[0]
          : room.hostId,
    };

    this.rooms.set(roomId, updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  addToQueue(
    roomId: string,
    trackUri: string,
  ): Room {
    const room = this.getStoredRoom(roomId);

    const updatedRoom: Room = {
      ...room,
      queue: [...room.queue, trackUri],
    };

    this.rooms.set(roomId, updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  removeFromQueue(
    roomId: string,
    index: number,
  ): Room {
    const room = this.getStoredRoom(roomId);

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= room.queue.length
    ) {
      throw new BadRequestException(
        'La posición indicada no existe en la cola.',
      );
    }

    const queue = [...room.queue];
    queue.splice(index, 1);

    const updatedRoom: Room = {
      ...room,
      queue,
    };

    this.rooms.set(roomId, updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  clearQueue(roomId: string): Room {
    const room = this.getStoredRoom(roomId);

    const updatedRoom: Room = {
      ...room,
      queue: [],
    };

    this.rooms.set(roomId, updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  setPlaybackState(
    roomId: string,
    isPlaying: boolean,
    position: number,
    trackUri?: string,
  ): Room {
    const room = this.getStoredRoom(roomId);

    const updatedRoom: Room = {
      ...room,
      isPlaying,
      position: Math.max(0, position),
      currentTrack:
        trackUri !== undefined
          ? trackUri
          : room.currentTrack,
    };

    this.rooms.set(roomId, updatedRoom);

    return this.cloneRoom(updatedRoom);
  }

  private getStoredRoom(roomId: string): Room {
    const room = this.rooms.get(roomId);

    if (!room) {
      throw new NotFoundException(
        'La sala solicitada no existe.',
      );
    }

    return room;
  }

  private cloneRoom(room: Room): Room {
    return {
      ...room,
      participants: [...room.participants],
      queue: [...room.queue],
      createdAt: new Date(room.createdAt),
    };
  }
}