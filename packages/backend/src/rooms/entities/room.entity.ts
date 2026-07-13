import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { User } from '../../users/user.entity';
import type {
  ControlMode,
  RoomStatus,
  SkipMode,
} from '../interfaces/room.interface';

@Entity('rooms')
@Index(['hostUserId'])
@Index(['status'])
@Index(['status', 'createdAt'])
export class RoomEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'varchar',
    length: 6,
    unique: true,
  })
  code!: string;

  @Column({
    type: 'varchar',
    length: 80,
  })
  name!: string;

  @Column({
    name: 'host_user_id',
    type: 'uuid',
  })
  hostUserId!: string;

  @ManyToOne(() => User, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'host_user_id' })
  hostUser!: User;

  @Column({
    type: 'varchar',
    length: 20,
  })
  status!: RoomStatus;

  @Column({
    name: 'control_mode',
    type: 'varchar',
    length: 20,
  })
  controlMode!: ControlMode;

  @Column({
    name: 'skip_mode',
    type: 'varchar',
    length: 20,
  })
  skipMode!: SkipMode;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt!: Date;

  @Column({
    name: 'archived_at',
    type: 'timestamptz',
    nullable: true,
  })
  archivedAt!: Date | null;
}
