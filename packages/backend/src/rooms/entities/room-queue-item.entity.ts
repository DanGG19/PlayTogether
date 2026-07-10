import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { User } from '../../users/user.entity';
import { RoomEntity } from './room.entity';
import { RoomPlaylistItemEntity } from './room-playlist-item.entity';

@Entity('room_queue_items')
@Index(['roomId', 'position'])
export class RoomQueueItemEntity {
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
    name: 'source_playlist_item_id',
    type: 'uuid',
    nullable: true,
  })
  sourcePlaylistItemId!: string | null;

  @ManyToOne(() => RoomPlaylistItemEntity, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'source_playlist_item_id' })
  sourcePlaylistItem!: RoomPlaylistItemEntity | null;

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
  })
  addedByUserId!: string;

  @ManyToOne(() => User, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'added_by_user_id' })
  addedByUser!: User;

  @Column({
    name: 'added_at',
    type: 'timestamptz',
  })
  addedAt!: Date;

  @Column({
    type: 'integer',
  })
  position!: number;
}
