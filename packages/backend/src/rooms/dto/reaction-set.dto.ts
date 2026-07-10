import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';

import {
  ALLOWED_REACTIONS,
  type AllowedReaction,
} from '../interfaces/room.interface';

export class ReactionSetDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  @Matches(/^[A-Za-z0-9]{22}$/)
  spotifyTrackId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  playbackVersion!: number;

  @IsIn([...ALLOWED_REACTIONS])
  reaction!: AllowedReaction;
}