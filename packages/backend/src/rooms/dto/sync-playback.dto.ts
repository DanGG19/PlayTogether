import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';

const spotifyTrackUriPattern =
  /^spotify:track:[A-Za-z0-9]+$/;

export class SyncPlaybackDto {
  @IsUUID()
  roomId!: string;

  @IsOptional()
  @IsString()
  @Matches(spotifyTrackUriPattern, {
    message:
      'La URI debe tener formato spotify:track:<id>.',
  })
  trackUri!: string | null;

  @IsBoolean()
  isPlaying!: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  position!: number;
}
