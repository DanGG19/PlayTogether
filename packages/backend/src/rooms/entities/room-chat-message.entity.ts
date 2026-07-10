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

@Entity('room_chat_messages')
@Index(['roomId', 'sentAt'])
@Index(['userId', 'sentAt'])
export class RoomChatMessageEntity {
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
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @ManyToOne(() => User, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    name: 'display_name_snapshot',
    type: 'varchar',
    length: 255,
  })
  displayNameSnapshot!: string;

  @Column({
    name: 'avatar_url_snapshot',
    type: 'text',
    nullable: true,
  })
  avatarUrlSnapshot!: string | null;

  @Column({
    type: 'varchar',
    length: 500,
  })
  message!: string;

  @Column({
    name: 'sent_at',
    type: 'timestamptz',
  })
  sentAt!: Date;
}
