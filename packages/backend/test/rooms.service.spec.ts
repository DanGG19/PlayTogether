import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { RoomsService } from '../src/rooms/rooms.service';
import { normalizeSpotifyTrackInput } from '../src/rooms/spotify-track';

const spotifyTrackId = '1234567890123456789012';
const secondSpotifyTrackId = 'ABCDEFGHIJKLMNOPQRSTUV';

function createService(): RoomsService {
  return new RoomsService(
    {
      getTrackMetadata: async (_userId, trackId) => ({
        spotifyTrackId: trackId,
        uri: `spotify:track:${trackId}`,
        name: `Cancion ${trackId.slice(0, 4)}`,
        artists: ['Artista real'],
        albumName: 'Album real',
        imageUrl: 'https://image.example/cover.jpg',
        durationMs: 181_000,
      }),
    },
    {
      findById: async (id) =>
        id === 'guest'
          ? ({
              displayName: 'Invitada',
            } as never)
          : ({
              displayName: 'Eduardo',
            } as never),
    },
  );
}

describe('RoomsService', () => {
  it('normaliza URL con query, URI e ID de Spotify', () => {
    expect(
      normalizeSpotifyTrackInput(
        `https://open.spotify.com/track/${spotifyTrackId}?si=abc`,
      ),
    ).toEqual({
      spotifyTrackId,
      uri: `spotify:track:${spotifyTrackId}`,
    });
    expect(
      normalizeSpotifyTrackInput(
        `spotify:track:${spotifyTrackId}`,
      ).spotifyTrackId,
    ).toBe(spotifyTrackId);
    expect(
      normalizeSpotifyTrackInput(spotifyTrackId).uri,
    ).toBe(`spotify:track:${spotifyTrackId}`);
  });

  it('rechaza formatos Spotify invalidos', () => {
    expect(() =>
      normalizeSpotifyTrackInput('https://example.com/x'),
    ).toThrow(BadRequestException);
  });

  it('crea una sala con miembros publicos seguros', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');

    expect(room.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(room.roomCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(room.memberProfiles[0]).toMatchObject({
      userId: 'host',
      displayName: 'Eduardo',
      role: 'host',
      isConnected: true,
    });
    expect('email' in room.memberProfiles[0]).toBe(false);
  });

  it('agrega metadata real a la cola sin crear una cancion activa falsa', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');

    const updatedRoom = await service.addToQueue(
      room.id,
      'host',
      spotifyTrackId,
    );

    expect(updatedRoom.currentTrack).toBeNull();
    expect(updatedRoom.queue[0]).toMatchObject({
      spotifyTrackId,
      uri: `spotify:track:${spotifyTrackId}`,
      name: 'Cancion 1234',
      artists: ['Artista real'],
      albumName: 'Album real',
      imageUrl: 'https://image.example/cover.jpg',
      durationMs: 181_000,
      addedByDisplayName: 'Eduardo',
    });
  });

  it('falla si no puede resolver metadata de Spotify', async () => {
    const service = new RoomsService();
    const room = await service.createRoom('host', 'Sala');

    await expect(
      service.addToQueue(room.id, 'host', spotifyTrackId),
    ).rejects.toThrow(BadRequestException);
  });

  it('startPlayback consume la primera cancion y emite play_track', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.addToQueue(room.id, 'host', spotifyTrackId);

    const state = service.startPlayback(room.id, 'host');
    const command = service.toPlaybackCommand(state);
    const updatedRoom = service.getRoom(room.id);

    expect(updatedRoom.currentTrack?.spotifyTrackId).toBe(
      spotifyTrackId,
    );
    expect(updatedRoom.queue).toEqual([]);
    expect(state.isPlaying).toBe(true);
    expect(state.position).toBe(0);
    expect(command).toMatchObject({
      action: 'play_track',
      trackUri: `spotify:track:${spotifyTrackId}`,
      positionMs: 0,
    });
  });

  it('next selecciona la siguiente cancion y guarda historial', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.addToQueue(room.id, 'host', spotifyTrackId);
    await service.addToQueue(
      room.id,
      'host',
      secondSpotifyTrackId,
    );
    service.startPlayback(room.id, 'host');

    const state = service.nextTrack(room.id, 'host');
    const updatedRoom = service.getRoom(room.id);

    expect(state.track?.spotifyTrackId).toBe(
      secondSpotifyTrackId,
    );
    expect(updatedRoom.history[0].spotifyTrackId).toBe(
      spotifyTrackId,
    );
  });

  it('track:ended duplicado no consume dos canciones', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.addToQueue(room.id, 'host', spotifyTrackId);
    await service.addToQueue(
      room.id,
      'host',
      secondSpotifyTrackId,
    );
    const started = service.startPlayback(room.id, 'host');

    service.processTrackEnded('host', {
      roomId: room.id,
      spotifyTrackId,
      playbackVersion: started.playbackVersion,
    });

    expect(() =>
      service.processTrackEnded('host', {
        roomId: room.id,
        spotifyTrackId,
        playbackVersion: started.playbackVersion,
      }),
    ).toThrow(BadRequestException);
    expect(service.getRoom(room.id).currentTrack?.spotifyTrackId).toBe(
      secondSpotifyTrackId,
    );
  });

  it('previous vuelve desde historial', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.addToQueue(room.id, 'host', spotifyTrackId);
    await service.addToQueue(
      room.id,
      'host',
      secondSpotifyTrackId,
    );
    service.startPlayback(room.id, 'host');
    service.nextTrack(room.id, 'host');

    const state = service.previousTrack(room.id, 'host');

    expect(state.track?.spotifyTrackId).toBe(spotifyTrackId);
    expect(service.getRoom(room.id).queue[0].spotifyTrackId).toBe(
      secondSpotifyTrackId,
    );
  });

  it('permite controlar a miembros en everyone y rechaza en host_only', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');

    expect(() =>
      service.controlPlayback(room.id, 'guest', {
        action: 'pause',
      }),
    ).not.toThrow();

    service.setControlMode(room.id, 'host', 'host_only');

    expect(() =>
      service.controlPlayback(room.id, 'guest', {
        action: 'pause',
      }),
    ).toThrow(ForbiddenException);
  });

  it('solo host cambia controlMode y archiva', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');

    expect(() =>
      service.setControlMode(
        room.id,
        'guest',
        'host_only',
      ),
    ).toThrow(ForbiddenException);
    expect(
      service.setControlMode(
        room.id,
        'host',
        'host_only',
      ).controlMode,
    ).toBe('host_only');
    expect(() =>
      service.archiveRoom(room.id, 'guest'),
    ).toThrow(ForbiddenException);
    expect(service.archiveRoom(room.id, 'host').status).toBe(
      'archived',
    );
  });

  it('entra, sale y abandona sin mezclar membresia y presencia', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');
    service.leaveRoom(room.id, 'guest');

    expect(service.getRoom(room.id).members).toContain(
      'guest',
    );
    expect(
      service.getRoom(room.id).connectedUserIds,
    ).not.toContain('guest');
    service.enterRoom(room.id, 'guest');
    expect(service.getRoom(room.id).connectedUserIds).toContain(
      'guest',
    );
    service.abandonRoom(room.id, 'guest');
    expect(service.getRoom(room.id).members).not.toContain(
      'guest',
    );
  });

  it('separa presencia conectada de presencia escuchando', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');

    const updatedRoom = service.updatePlaybackPresence(
      room.id,
      'guest',
      {
        playerReady: true,
        followingRoomPlayback: true,
        synchronizedPlaybackVersion: 3,
      },
    );

    expect(
      updatedRoom.playbackPresence.find(
        (presence) => presence.userId === 'guest',
      ),
    ).toMatchObject({
      playerReady: true,
      followingRoomPlayback: true,
      synchronizedPlaybackVersion: 3,
    });

    service.leaveRoom(room.id, 'guest');

    expect(
      service.getRoom(room.id).playbackPresence.find(
        (presence) => presence.userId === 'guest',
      ),
    ).toMatchObject({
      playerReady: false,
      followingRoomPlayback: false,
      synchronizedPlaybackVersion: null,
    });
  });

  it('calcula mayoria estricta y evita votos dobles por userId', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');
    await service.addToQueue(room.id, 'host', spotifyTrackId);
    await service.addToQueue(
      room.id,
      'host',
      secondSpotifyTrackId,
    );
    const started = service.startPlayback(room.id, 'host');

    const firstVote = service.toggleSkipVote(
      room.id,
      'guest',
      spotifyTrackId,
      started.playbackVersion,
    );

    expect(firstVote.playbackState).toBeNull();
    expect(firstVote.room.skipVote).toMatchObject({
      votes: ['guest'],
      requiredVotes: 2,
    });

    const withdrawnVote = service.toggleSkipVote(
      room.id,
      'guest',
      spotifyTrackId,
      started.playbackVersion,
    );

    expect(withdrawnVote.room.skipVote.votes).toEqual([]);

    service.toggleSkipVote(
      room.id,
      'guest',
      spotifyTrackId,
      started.playbackVersion,
    );
    const majority = service.toggleSkipVote(
      room.id,
      'host',
      spotifyTrackId,
      started.playbackVersion,
    );

    expect(majority.playbackState?.track?.spotifyTrackId).toBe(
      secondSpotifyTrackId,
    );
    expect(service.getRoom(room.id).skipVote.votes).toEqual([]);
  });

  it('rechaza voto antiguo despues de cambiar cancion', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.addToQueue(room.id, 'host', spotifyTrackId);
    await service.addToQueue(
      room.id,
      'host',
      secondSpotifyTrackId,
    );
    const started = service.startPlayback(room.id, 'host');
    service.nextTrack(room.id, 'host');

    expect(() =>
      service.toggleSkipVote(
        room.id,
        'host',
        spotifyTrackId,
        started.playbackVersion,
      ),
    ).toThrow(BadRequestException);
  });

  it('solo host cambia skipMode y direct respeta controlMode', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');

    expect(() =>
      service.setSkipMode(room.id, 'guest', 'direct'),
    ).toThrow(ForbiddenException);
    expect(
      service.setSkipMode(room.id, 'host', 'direct').skipMode,
    ).toBe('direct');

    service.setControlMode(room.id, 'host', 'host_only');
    expect(() =>
      service.nextTrack(room.id, 'guest'),
    ).toThrow(ForbiddenException);
  });

  it('guarda chat en memoria con limites y rate limit', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-08T12:00:00.000Z'));
    const service = createService();
    const room = await service.createRoom('host', 'Sala');

    expect(() =>
      service.sendChatMessage(room.id, 'host', '   '),
    ).toThrow(BadRequestException);
    expect(
      service.sendChatMessage(room.id, 'host', ' Hola '),
    ).toMatchObject({
      displayName: 'Eduardo',
      message: 'Hola',
    });
    expect(() =>
      service.sendChatMessage(room.id, 'host', 'Muy rapido'),
    ).toThrow(BadRequestException);

    vi.advanceTimersByTime(1_000);

    for (let index = 0; index < 105; index += 1) {
      service.sendChatMessage(
        room.id,
        'host',
        `Mensaje ${index}`,
      );
      vi.advanceTimersByTime(1_000);
    }

    expect(service.getChatHistory(room.id, 'host')).toHaveLength(
      100,
    );
    vi.useRealTimers();
  });

  it('maneja reacciones por version y emite burst solo al establecer', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-08T12:00:00.000Z'));
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');
    await service.addToQueue(room.id, 'host', spotifyTrackId);
    const started = service.startPlayback(room.id, 'host');

    const firstReaction = service.setReaction(
      room.id,
      'guest',
      spotifyTrackId,
      started.playbackVersion,
      '🔥',
    );

    expect(firstReaction.state.counts[0]).toMatchObject({
      reaction: '🔥',
      count: 1,
    });
    expect(firstReaction.burst).toMatchObject({
      reaction: '🔥',
      displayName: 'Invitada',
    });

    vi.advanceTimersByTime(650);

    const replacedReaction = service.setReaction(
      room.id,
      'guest',
      spotifyTrackId,
      started.playbackVersion,
      '❤️',
    );

    expect(
      replacedReaction.state.reactionsByUser.guest,
    ).toBe('❤️');

    vi.advanceTimersByTime(650);

    const removedReaction = service.setReaction(
      room.id,
      'guest',
      spotifyTrackId,
      started.playbackVersion,
      '❤️',
    );

    expect(
      removedReaction.state.reactionsByUser.guest,
    ).toBeUndefined();
    expect(removedReaction.burst).toBeNull();

    expect(() =>
      service.setReaction(
        room.id,
        'guest',
        spotifyTrackId,
        started.playbackVersion + 1,
        '🔥',
      ),
    ).toThrow(BadRequestException);
    vi.useRealTimers();
  });

  it('rechaza codigo inexistente e invalido', async () => {
    const service = createService();

    await expect(
      service.joinRoom('ZZZZZZ', 'guest'),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.joinRoom('', 'guest'),
    ).rejects.toThrow(BadRequestException);
  });

  it('evita union duplicada', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');

    await service.joinRoom(room.roomCode, 'guest');

    await expect(
      service.joinRoom(room.roomCode, 'guest'),
    ).rejects.toThrow(BadRequestException);
  });

  it('abandonar transfiere host y elimina la ultima sala', async () => {
    const service = createService();
    const room = await service.createRoom('host', 'Sala');
    await service.joinRoom(room.roomCode, 'guest');

    expect(
      service.abandonRoom(room.id, 'host')?.hostId,
    ).toBe('guest');
    expect(
      service.abandonRoom(room.id, 'guest'),
    ).toBeNull();
    expect(service.getAllRooms()).toEqual([]);
  });
});
