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

@Entity('room_members')
@Index(['roomId'])
@Index(['userId'])
export class RoomMemberEntity {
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
    type: 'varchar',
    length: 20,
  })
  role!: 'host' | 'member';

  @Column({
    name: 'joined_at',
    type: 'timestamptz',
  })
  joinedAt!: Date;

  @Column({
    name: 'left_at',
    type: 'timestamptz',
    nullable: true,
  })
  leftAt!: Date | null;
}
