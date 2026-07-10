import { Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';

export class TrackEndedDto {
  @IsUUID()
  roomId!: string;

  @IsString()
  @Matches(/^[A-Za-z0-9]{22}$/)
  spotifyTrackId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  playbackVersion!: number;
}
