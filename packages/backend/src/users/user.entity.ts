import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'varchar',
    length: 255,
    unique: true,
  })
  spotifyId!: string;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  displayName!: string | null;

  @Column({
    type: 'varchar',
    length: 320,
    nullable: true,
  })
  email!: string | null;

  @Column({
    type: 'varchar',
    length: 2,
    nullable: true,
  })
  country!: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  product!: string | null;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
  })
  accessToken!: string | null;

  @Column({
    type: 'text',
    nullable: true,
    select: false,
  })
  refreshToken!: string | null;

  @Column({
    type: 'timestamptz',
    nullable: true,
    select: false,
  })
  tokenExpiresAt!: Date | null;

  @CreateDateColumn({
    type: 'timestamptz',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    type: 'timestamptz',
  })
  updatedAt!: Date;
}
