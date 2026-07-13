import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';

import type { RoomTrack } from '../interfaces/room.interface';
import { RoomEntity } from './room.entity';

@Entity('room_playback_state')
export class RoomPlaybackStateEntity {
  @PrimaryColumn({
    name: 'room_id',
    type: 'uuid',
  })
  roomId!: string;

  @OneToOne(() => RoomEntity, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'room_id' })
  room!: RoomEntity;

  @Column({
    name: 'current_spotify_track_id',
    type: 'varchar',
    length: 22,
    nullable: true,
  })
  currentSpotifyTrackId!: string | null;

  @Column({
    name: 'current_uri',
    type: 'varchar',
    length: 80,
    nullable: true,
  })
  currentUri!: string | null;

  @Column({
    name: 'current_track_snapshot',
    type: 'jsonb',
    nullable: true,
  })
  currentTrackSnapshot!: RoomTrack | null;

  @Column({
    name: 'is_playing',
    type: 'boolean',
    default: false,
  })
  isPlaying!: boolean;

  @Column({
    name: 'position_ms',
    type: 'integer',
    default: 0,
  })
  positionMs!: number;

  @Column({
    name: 'playback_version',
    type: 'integer',
    default: 0,
  })
  playbackVersion!: number;

  @Column({
    name: 'last_updated_at',
    type: 'timestamptz',
  })
  lastUpdatedAt!: Date;
}
