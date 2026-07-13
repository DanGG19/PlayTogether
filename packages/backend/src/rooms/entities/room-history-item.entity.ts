import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { User } from '../../users/user.entity';
import { RoomEntity } from './room.entity';

@Entity('room_history_items')
@Index(['roomId', 'position'])
@Index(['roomId', 'playbackVersion'])
export class RoomHistoryItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'room_id',
    type: 'uuid',
  })
  roomId!: string;

  @ManyToOne(() => RoomEntity, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'room_id' })
  room!: RoomEntity;

  @Column({
    name: 'spotify_track_id',
    type: 'varchar',
    length: 22,
  })
  spotifyTrackId!: string;

  @Column({
    type: 'varchar',
    length: 80,
  })
  uri!: string;

  @Column({
    type: 'varchar',
    length: 255,
  })
  name!: string;

  @Column({
    type: 'jsonb',
  })
  artists!: string[];

  @Column({
    name: 'album_name',
    type: 'varchar',
    length: 255,
  })
  albumName!: string;

  @Column({
    name: 'image_url',
    type: 'text',
    nullable: true,
  })
  imageUrl!: string | null;

  @Column({
    name: 'duration_ms',
    type: 'integer',
  })
  durationMs!: number;

  @Column({
    name: 'added_by_user_id',
    type: 'uuid',
    nullable: true,
  })
  addedByUserId!: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'added_by_user_id' })
  addedByUser!: User | null;

  @Column({
    name: 'added_by_display_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  addedByDisplayName!: string | null;

  @Column({
    name: 'playback_version',
    type: 'integer',
  })
  playbackVersion!: number;

  @Column({
    type: 'integer',
  })
  position!: number;

  @Column({
    name: 'started_at',
    type: 'timestamptz',
    nullable: true,
  })
  startedAt!: Date | null;

  @Column({
    name: 'ended_at',
    type: 'timestamptz',
    nullable: true,
  })
  endedAt!: Date | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;
}
